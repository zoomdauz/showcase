// Package jobs — универсальная очередь отложенных задач тенантов.
//
// Момент выполнения задачи обычно известен заранее из бизнес-события: истекает срок позиции
// в стоп-листе, заказ не приняли за отведённые минуты. Раньше такие задачи искал cron,
// обходивший веером БД всех тенантов по расписанию: обход открывал пулы всех клиентов ради
// выборки, которая почти всегда пуста, упирался в max_connections и приходил к тенанту с
// опозданием в минуты. Здесь момент известен сразу и лежит строкой в общей БД, а воркер спит
// до ближайшей задачи и открывает пул только того тенанта, чья задача подошла.
//
// Пакет — обобщение двух сложившихся планировщиков (pkg/posschedule, pkg/notifications).
// Они пока живут отдельно: перенос отправки предзаказов на кассу и рассылок уведомлений сюда —
// отдельная правка со своим порядком выката.
package jobs

import (
	"errors"
	"fmt"
	"sync"
	"time"

	shared "zoomda/pkg/shared/models"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Handler выполняет одну задачу. db — пул БД тенанта, уже открытый воркером.
//
// Возвращаемое значение управляет судьбой строки очереди:
//   - nil                  — задача выполнена, строка закрывается;
//   - Again(t)             — повторить в момент t, попытка не тратится (обработчик сам решил,
//     что работа продолжится: остались ещё не истёкшие позиции, нужен следующий повтор);
//   - ошибка с ErrDrop     — повод отпал, повторять нечего;
//   - ошибка с ErrGiveUp   — повтор детерминированно бесполезен, закрыть как неудачу;
//   - любая другая ошибка  — временный сбой, будет повтор с бэкоффом до maxAttempts.
type Handler func(db *gorm.DB, job shared.JobQueue) error

var (
	// ErrDrop — делать больше нечего: заказ уже приняли, позиция удалена, настройка выключена.
	ErrDrop = errors.New("jobs: повод отпал")
	// ErrGiveUp — повторять бессмысленно: задача составлена неверно или внешняя система
	// отказала по существу.
	ErrGiveUp = errors.New("jobs: повторять бессмысленно")
)

// Reschedule — просьба обработчика вернуться к задаче в назначенный момент. Это не ошибка:
// попытка не тратится, last_error не пишется.
type Reschedule struct{ At time.Time }

func (r *Reschedule) Error() string {
	return fmt.Sprintf("jobs: повтор в %s", r.At.Format(time.RFC3339))
}

// Again — сахар для возврата из обработчика: повторить задачу в момент at.
func Again(at time.Time) error { return &Reschedule{At: at} }

var (
	handlersMu sync.RWMutex
	handlers   = make(map[string]Handler)
)

// Register привязывает обработчик к виду задачи. Зовётся при старте процесса, до Init.
// Повторная регистрация одного вида заменяет обработчик — это ошибка сборки программы,
// а не рантайма, поэтому шумим только в лог при первом же тике (см. worker.runJob).
func Register(kind string, h Handler) {
	handlersMu.Lock()
	defer handlersMu.Unlock()
	handlers[kind] = h
}

func handlerFor(kind string) (Handler, bool) {
	handlersMu.RLock()
	defer handlersMu.RUnlock()
	h, ok := handlers[kind]
	return h, ok
}

type scheduler struct {
	sharedDb *gorm.DB

	// wake будит воркер, не дожидаясь таймера: задачу завели или перенесли на более раннее время.
	wake chan struct{}

	// slots ограничивает число тенантов, обрабатываемых одновременно, busy — тенанты, чьи
	// задачи выполняются прямо сейчас. Задачи одного тенанта идут последовательно: пул тенанта
	// невелик (5 соединений), и веер по нему ровно то, от чего этот пакет уходит.
	slots chan struct{}
	mu    sync.Mutex
	busy  map[string]struct{}

	// lastSweep — когда последний раз гоняли служебные проходы по очереди (см. worker.sweep).
	lastSweep time.Time
}

var (
	sched     *scheduler
	schedOnce sync.Once
)

// Init подключает очередь к общей БД и запускает воркер. Вызывается один раз при старте API;
// повторные вызовы игнорируются.
func Init(sharedDb *gorm.DB) {
	schedOnce.Do(func() {
		sched = newScheduler(sharedDb)
		go sched.loop()
	})
}

// UseDB подключает очередь к общей БД без воркера — для cron-процесса, который только
// сверяет очередь: выполняет задачи воркер в процессе API.
func UseDB(sharedDb *gorm.DB) {
	schedOnce.Do(func() {
		sched = newScheduler(sharedDb)
	})
}

func newScheduler(sharedDb *gorm.DB) *scheduler {
	return &scheduler{
		sharedDb: sharedDb,
		wake:     make(chan struct{}, 1),
		slots:    make(chan struct{}, maxParallelTenants),
		busy:     make(map[string]struct{}),
	}
}

func validate(tenant, kind string) error {
	if sched == nil {
		return errors.New("jobs: очередь не инициализирована")
	}
	if tenant == "" || kind == "" {
		return errors.New("jobs: пустой тенант или вид задачи")
	}
	return nil
}

func row(tenant, kind, key, payload string, runAt time.Time) shared.JobQueue {
	return shared.JobQueue{
		Tenant:  tenant,
		Kind:    kind,
		Key:     key,
		Payload: payload,
		RunAt:   runAt,
		Status:  shared.JobPending,
	}
}

func conflictColumns() []clause.Column {
	return []clause.Column{{Name: "tenant"}, {Name: "kind"}, {Name: "key"}}
}

// Schedule ставит задачу на момент runAt. Повторный вызов переносит время и возвращает задачу
// в работу: сущность поправили — задача должна отработать по новым данным, даже если прошлые
// попытки провалились.
func Schedule(tenant, kind, key string, runAt time.Time, payload string) error {
	if err := validate(tenant, kind); err != nil {
		return err
	}
	r := row(tenant, kind, key, payload, runAt)
	return sched.sharedDb.Clauses(clause.OnConflict{
		Columns: conflictColumns(),
		DoUpdates: clause.Assignments(map[string]interface{}{
			"payload":    payload,
			"run_at":     runAt,
			"status":     shared.JobPending,
			"attempts":   0,
			"last_error": nil,
			"updated_at": time.Now(),
		}),
	}).Create(&r).Error
}

// Ensure ставит задачу, только если её ещё нет, — для сверки из cron. Задача, не попавшая в
// очередь (сбой записи, сущность заведена до выката), всё равно отработает, а уже разобранная
// (done, failed, cancelled) повторно в работу не берётся.
func Ensure(tenant, kind, key string, runAt time.Time, payload string) error {
	if err := validate(tenant, kind); err != nil {
		return err
	}
	r := row(tenant, kind, key, payload, runAt)
	return sched.sharedDb.Clauses(clause.OnConflict{
		Columns:   conflictColumns(),
		DoNothing: true,
	}).Create(&r).Error
}

// Advance ставит задачу на runAt по правилу «побеждает раннее»: если задачи нет — заводит,
// если она уже разобрана — возвращает в работу, если ждёт более позднего момента — двигает
// ближе. Нужна задачам «одна на тенанта», которые обслуживают набор сроков: приход более
// раннего срока обязан подвинуть подъём, а более поздний — нет.
//
// Задачу, выполняющуюся прямо сейчас, не трогает: обработчик в конце сам назначает следующий
// срок по актуальным данным.
func Advance(tenant, kind, key string, runAt time.Time) error {
	if err := validate(tenant, kind); err != nil {
		return err
	}
	r := row(tenant, kind, key, "", runAt)
	return sched.sharedDb.Clauses(advanceConflict(runAt)).Create(&r).Error
}

// advanceConflict — условие апсерта «побеждает раннее». Выполняющуюся задачу не трогаем:
// обработчик в конце сам назначит следующий срок по актуальным данным. Уже разобранную
// (done, failed, cancelled) возвращаем в работу — иначе повторяющаяся задача с постоянным
// ключом больше никогда бы не поднялась.
func advanceConflict(runAt time.Time) clause.OnConflict {
	return clause.OnConflict{
		Columns: conflictColumns(),
		DoUpdates: clause.Assignments(map[string]interface{}{
			"run_at":     runAt,
			"status":     shared.JobPending,
			"attempts":   0,
			"last_error": nil,
			"updated_at": time.Now(),
		}),
		Where: clause.Where{Exprs: []clause.Expression{clause.Expr{
			SQL:  "job_queue.status <> ? AND (job_queue.status <> ? OR job_queue.run_at > ?)",
			Vars: []interface{}{shared.JobRunning, shared.JobPending, runAt},
		}}},
	}
}

// Cancel снимает задачу с очереди — повод отпал на стороне вызывающего.
func Cancel(tenant, kind, key string) error {
	if err := validate(tenant, kind); err != nil {
		return err
	}
	return sched.sharedDb.Model(&shared.JobQueue{}).
		Where(`tenant = ? AND kind = ? AND "key" = ? AND status IN ?`, tenant, kind, key,
			[]string{shared.JobPending, shared.JobRunning}).
		Updates(map[string]interface{}{
			"status":     shared.JobCancelled,
			"updated_at": time.Now(),
		}).Error
}

// Signal будит воркер, не дожидаясь таймера. Зовётся после постановки задачи, которой пора
// прямо сейчас или вот-вот; сигнал доходит только до воркера своего процесса, чужие строки
// подхватываются очередным тиком.
func Signal() {
	if sched == nil {
		return
	}
	select {
	case sched.wake <- struct{}{}:
	default:
	}
}
