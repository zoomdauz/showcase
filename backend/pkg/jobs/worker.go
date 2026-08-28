package jobs

import (
	"errors"
	"fmt"
	"time"

	"zoomda/pkg/database"
	"zoomda/pkg/logger"
	shared "zoomda/pkg/shared/models"

	"gorm.io/gorm"
)

const (
	// idleSleep — потолок ожидания вхолостую. Воркер спит до ближайшей задачи, но просыпается
	// хотя бы раз в минуту: строку мог добавить другой процесс (сверка из cron, правка в БД
	// руками), а сигнал Signal доходит только до воркера своего процесса.
	idleSleep = time.Minute

	// runningTimeout — после какого молчания строка, взятая в работу, считается брошенной.
	// Процесс мог упасть между захватом строки и завершением задачи.
	runningTimeout = 5 * time.Minute

	// heartbeatInterval — как часто выполняющаяся задача продлевает аренду строки, чтобы
	// её не подхватили как брошенную.
	heartbeatInterval = time.Minute

	// batchSize — сколько строк разбираем за тик. Ограничение защищает от разбора
	// накопившегося бэклога одним залпом.
	batchSize = 100

	// maxAttempts — лимит попыток на задачу при временных сбоях.
	maxAttempts = 5

	// retryBackoff — база паузы перед следующей попыткой: 1, 2, 3, 4 минуты.
	retryBackoff = time.Minute

	// staleAfter — задача, до которой не дошли за сутки (тенант удалён, БД недоступна),
	// закрывается: выполнять её поздно, а очередь не должна расти вечно.
	staleAfter = 24 * time.Hour

	// keepTerminalFor — сколько держим разобранные строки. Нужны для разбора «почему не
	// сработало»; дольше — только рост таблицы.
	keepTerminalFor = 7 * 24 * time.Hour

	// maxParallelTenants — сколько тенантов обслуживаем одновременно. Задачи одного тенанта
	// идут последовательно: его пул невелик (5 соединений).
	maxParallelTenants = 4

	// sweepInterval — как часто гоняем служебные проходы (возврат брошенных, закрытие
	// просроченных, удаление старых). На каждом тике это лишняя нагрузка на общую БД.
	sweepInterval = time.Minute
)

func (s *scheduler) loop() {
	timer := time.NewTimer(0)
	defer timer.Stop()
	for {
		wait := s.tick()

		if !timer.Stop() {
			select {
			case <-timer.C:
			default:
			}
		}
		timer.Reset(wait)

		select {
		case <-timer.C:
		case <-s.wake:
		}
	}
}

// tick разбирает подошедшие задачи и возвращает, сколько спать до следующей.
func (s *scheduler) tick() (wait time.Duration) {
	defer func() {
		if r := recover(); r != nil {
			logger.Error(fmt.Sprintf("jobs: паника в тике очереди: %v", r))
			// Без явной паузы цикл ушёл бы в непрерывный повтор падающего тика.
			wait = idleSleep
		}
	}()

	now := time.Now()
	s.sweep(now)

	var due []shared.JobQueue
	if err := s.sharedDb.
		Where("status = ?", shared.JobPending).
		Where("run_at <= ?", now).
		Order("run_at").
		Limit(batchSize).
		Find(&due).Error; err != nil {
		logger.Error(fmt.Sprintf("jobs: выборка очереди: %v", err))
		return idleSleep
	}

	// Группируем по тенанту, чтобы пул тенанта открывался один раз на всю пачку.
	byTenant := make(map[string][]shared.JobQueue, len(due))
	for _, job := range due {
		byTenant[job.Tenant] = append(byTenant[job.Tenant], job)
	}
	for tenant, rows := range byTenant {
		s.dispatch(tenant, rows)
	}

	return s.nextWait(now)
}

// sweep приводит очередь в порядок: возвращает брошенные строки, закрывает просроченные и
// убирает давно разобранные. Гоняется не чаще sweepInterval.
func (s *scheduler) sweep(now time.Time) {
	s.mu.Lock()
	if now.Sub(s.lastSweep) < sweepInterval {
		s.mu.Unlock()
		return
	}
	s.lastSweep = now
	s.mu.Unlock()

	// Строки, зависшие в running: процесс мог упасть между захватом и завершением задачи.
	if err := s.sharedDb.Model(&shared.JobQueue{}).
		Where("status = ? AND updated_at < ?", shared.JobRunning, now.Add(-runningTimeout)).
		Updates(map[string]interface{}{"status": shared.JobPending, "updated_at": now}).Error; err != nil {
		logger.Error(fmt.Sprintf("jobs: возврат брошенных строк: %v", err))
	}

	// Предохранитель от вечно висящих строк: иначе такая строка давала бы ошибку каждый тик.
	if err := s.sharedDb.Model(&shared.JobQueue{}).
		Where("status = ? AND run_at < ?", shared.JobPending, now.Add(-staleAfter)).
		Updates(map[string]interface{}{
			"status":     shared.JobFailed,
			"last_error": "срок выполнения истёк",
			"updated_at": now,
		}).Error; err != nil {
		logger.Error(fmt.Sprintf("jobs: закрытие просроченных строк: %v", err))
	}

	if err := s.sharedDb.
		Where("status IN ? AND updated_at < ?",
			[]string{shared.JobDone, shared.JobFailed, shared.JobCancelled}, now.Add(-keepTerminalFor)).
		Delete(&shared.JobQueue{}).Error; err != nil {
		logger.Error(fmt.Sprintf("jobs: удаление разобранных строк: %v", err))
	}
}

// dispatch запускает задачи тенанта в отдельной горутине, если он не занят и есть свободный
// слот. Не запустившиеся строки остаются в очереди и уедут, когда слот освободится.
func (s *scheduler) dispatch(tenant string, rows []shared.JobQueue) {
	s.mu.Lock()
	if _, running := s.busy[tenant]; running {
		s.mu.Unlock()
		return
	}
	s.busy[tenant] = struct{}{}
	s.mu.Unlock()

	select {
	case s.slots <- struct{}{}:
	default:
		s.mu.Lock()
		delete(s.busy, tenant)
		s.mu.Unlock()
		return
	}

	go func() {
		defer func() {
			if r := recover(); r != nil {
				logger.ErrorTenant(tenant, fmt.Sprintf("jobs: паника при выполнении задач: %v", r), nil)
			}
			<-s.slots
			s.mu.Lock()
			delete(s.busy, tenant)
			s.mu.Unlock()
			// Слот освободился — возможно, ждут другие задачи этого тенанта.
			Signal()
		}()

		s.runTenant(tenant, rows)
	}()
}

func (s *scheduler) runTenant(tenant string, rows []shared.JobQueue) {
	db, err := database.GetTenantDBExisting(tenant, s.sharedDb)
	if err != nil {
		// БД тенанта временно недоступна — строки остаются pending и уедут следующим тиком.
		logger.ErrorTenant(tenant, "jobs: БД тенанта недоступна", err)
		return
	}

	for _, job := range rows {
		if !s.claim(job) {
			continue
		}
		stop := s.heartbeat(job.ID)
		cause := runJob(db, job)
		stop()
		s.finish(job, cause)
	}
}

// claim переводит строку в running. Задачу выполнит только тот, кто перевёл строку сам, —
// защита от двойного выполнения, если процессов с воркером станет больше одного.
func (s *scheduler) claim(job shared.JobQueue) bool {
	res := s.sharedDb.Model(&shared.JobQueue{}).
		Where("id = ? AND status = ?", job.ID, shared.JobPending).
		Updates(map[string]interface{}{
			"status":     shared.JobRunning,
			"updated_at": time.Now(),
		})
	if res.Error != nil {
		logger.ErrorTenant(job.Tenant, "jobs: захват строки очереди", res.Error)
		return false
	}
	return res.RowsAffected == 1
}

// heartbeat продлевает аренду строки, пока задача выполняется. Возвращает функцию остановки.
func (s *scheduler) heartbeat(id uint64) func() {
	done := make(chan struct{})
	go func() {
		ticker := time.NewTicker(heartbeatInterval)
		defer ticker.Stop()
		for {
			select {
			case <-done:
				return
			case <-ticker.C:
				if err := s.sharedDb.Model(&shared.JobQueue{}).
					Where("id = ? AND status = ?", id, shared.JobRunning).
					Update("updated_at", time.Now()).Error; err != nil {
					logger.Error(fmt.Sprintf("jobs: продление аренды строки %d: %v", id, err))
				}
			}
		}
	}()
	return func() { close(done) }
}

// runJob вызывает обработчик вида задачи, превращая панику в обычную ошибку: одна битая
// задача не должна ронять воркер.
func runJob(db *gorm.DB, job shared.JobQueue) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("паника в обработчике: %v", r)
		}
	}()

	h, ok := handlerFor(job.Kind)
	if !ok {
		// Вид задачи не зарегистрирован: строку завёл более новый код, а выполняет старый
		// процесс. Повтор не поможет — нужен выкат.
		return fmt.Errorf("%w: неизвестный вид задачи %q", ErrGiveUp, job.Kind)
	}

	return h(db, job)
}

// finish записывает исход выполнения в очередь.
func (s *scheduler) finish(job shared.JobQueue, cause error) {
	upd := decide(job, cause, time.Now())

	if err := s.sharedDb.Model(&shared.JobQueue{}).Where("id = ?", job.ID).Updates(upd).Error; err != nil {
		logger.ErrorTenant(job.Tenant, fmt.Sprintf("jobs: обновление очереди id=%d", job.ID), err)
	}

	// Про перенос и снятие не шумим: это штатные исходы, а не сбои.
	var reschedule *Reschedule
	if cause != nil && !errors.As(cause, &reschedule) && !errors.Is(cause, ErrDrop) {
		logger.ErrorTenant(job.Tenant, fmt.Sprintf("jobs: задача %s key=%q", job.Kind, job.Key), cause)
	}
}

// decide — какое обновление строки соответствует исходу выполнения. Вынесено отдельно от
// записи в БД: это вся политика повторов очереди, и проверять её надо без базы.
func decide(job shared.JobQueue, cause error, now time.Time) map[string]interface{} {
	upd := map[string]interface{}{"updated_at": now}

	var reschedule *Reschedule
	switch {
	case cause == nil:
		upd["status"] = shared.JobDone
		upd["last_error"] = nil

	case errors.As(cause, &reschedule):
		// Обработчик сам назначил следующий срок: работа не закончена, но и не провалилась.
		upd["status"] = shared.JobPending
		upd["run_at"] = reschedule.At
		upd["attempts"] = 0
		upd["last_error"] = nil

	case errors.Is(cause, ErrDrop):
		upd["status"] = shared.JobCancelled
		upd["last_error"] = cause.Error()

	case errors.Is(cause, ErrGiveUp):
		upd["status"] = shared.JobFailed
		upd["attempts"] = maxAttempts
		upd["last_error"] = cause.Error()

	default:
		attempts := job.Attempts + 1
		upd["attempts"] = attempts
		upd["last_error"] = cause.Error()
		if attempts >= maxAttempts {
			upd["status"] = shared.JobFailed
		} else {
			upd["status"] = shared.JobPending
			upd["run_at"] = now.Add(time.Duration(attempts) * retryBackoff)
		}
	}

	return upd
}

// nextWait — сколько спать до ближайшей запланированной задачи, но не дольше idleSleep.
func (s *scheduler) nextWait(now time.Time) time.Duration {
	var next []shared.JobQueue
	if err := s.sharedDb.
		Select("run_at").
		Where("status = ? AND run_at > ?", shared.JobPending, now).
		Order("run_at").
		Limit(1).
		Find(&next).Error; err != nil {
		logger.Error(fmt.Sprintf("jobs: расчёт ближайшей задачи: %v", err))
		return idleSleep
	}

	if len(next) == 0 {
		return idleSleep
	}
	wait := time.Until(next[0].RunAt)
	switch {
	case wait <= 0:
		return time.Second
	case wait > idleSleep:
		return idleSleep
	default:
		return wait
	}
}
