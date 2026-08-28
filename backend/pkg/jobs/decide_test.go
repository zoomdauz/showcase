package jobs

import (
	"errors"
	"fmt"
	"testing"
	"time"

	shared "zoomda/pkg/shared/models"
)

func TestDecideSuccess(t *testing.T) {
	now := time.Now()
	upd := decide(shared.JobQueue{Attempts: 3}, nil, now)

	if upd["status"] != shared.JobDone {
		t.Fatalf("успех обязан закрывать строку как done, получено %v", upd["status"])
	}
	if upd["last_error"] != nil {
		t.Fatalf("успех обязан стирать прошлую ошибку, получено %v", upd["last_error"])
	}
	if _, ok := upd["run_at"]; ok {
		t.Fatal("успех не должен переносить время")
	}
}

func TestDecideReschedule(t *testing.T) {
	now := time.Now()
	at := now.Add(5 * time.Minute)
	upd := decide(shared.JobQueue{Attempts: 2}, Again(at), now)

	if upd["status"] != shared.JobPending {
		t.Fatalf("перенос обязан вернуть строку в pending, получено %v", upd["status"])
	}
	if upd["run_at"] != at {
		t.Fatalf("перенос обязан выставить назначенное время, получено %v", upd["run_at"])
	}
	// Попытка не тратится: обработчик сам решил вернуться, это не сбой.
	if upd["attempts"] != 0 {
		t.Fatalf("перенос не должен тратить попытку, получено %v", upd["attempts"])
	}
	if upd["last_error"] != nil {
		t.Fatalf("перенос не ошибка, last_error обязан очищаться, получено %v", upd["last_error"])
	}
}

func TestDecideDrop(t *testing.T) {
	upd := decide(shared.JobQueue{}, fmt.Errorf("заказ уже приняли: %w", ErrDrop), time.Now())

	if upd["status"] != shared.JobCancelled {
		t.Fatalf("отпавший повод обязан давать cancelled, получено %v", upd["status"])
	}
	if _, ok := upd["run_at"]; ok {
		t.Fatal("снятая задача не должна переназначаться")
	}
}

func TestDecideGiveUp(t *testing.T) {
	upd := decide(shared.JobQueue{Attempts: 1}, fmt.Errorf("касса отклонила: %w", ErrGiveUp), time.Now())

	if upd["status"] != shared.JobFailed {
		t.Fatalf("бесполезный повтор обязан давать failed, получено %v", upd["status"])
	}
	// Счётчик добивается до предела: строка не должна выглядеть «ещё можно попробовать».
	if upd["attempts"] != maxAttempts {
		t.Fatalf("отказ по существу обязан исчерпывать попытки, получено %v", upd["attempts"])
	}
}

func TestDecideRetryBackoffGrows(t *testing.T) {
	now := time.Now()

	for attempts := 0; attempts < maxAttempts-1; attempts++ {
		upd := decide(shared.JobQueue{Attempts: attempts}, errors.New("таймаут"), now)

		if upd["status"] != shared.JobPending {
			t.Fatalf("попытка %d: временный сбой обязан оставлять строку в работе, получено %v", attempts, upd["status"])
		}
		if upd["attempts"] != attempts+1 {
			t.Fatalf("попытка %d: счётчик обязан расти, получено %v", attempts, upd["attempts"])
		}

		want := now.Add(time.Duration(attempts+1) * retryBackoff)
		if got := upd["run_at"]; got != want {
			t.Fatalf("попытка %d: пауза обязана расти с номером попытки, ожидалось %v, получено %v", attempts, want, got)
		}
	}
}

func TestDecideRetryExhausted(t *testing.T) {
	upd := decide(shared.JobQueue{Attempts: maxAttempts - 1}, errors.New("БД недоступна"), time.Now())

	if upd["status"] != shared.JobFailed {
		t.Fatalf("исчерпанные попытки обязаны давать failed, получено %v", upd["status"])
	}
	if _, ok := upd["run_at"]; ok {
		t.Fatal("исчерпанная задача не должна получать новое время — иначе повторы вечны")
	}
	if upd["last_error"] == nil {
		t.Fatal("причина последнего сбоя обязана сохраняться")
	}
}

// Обёрнутый перенос обязан распознаваться: обработчик вправе добавить контекст.
func TestDecideRescheduleWrapped(t *testing.T) {
	at := time.Now().Add(time.Hour)
	upd := decide(shared.JobQueue{}, fmt.Errorf("следующий срок: %w", Again(at)), time.Now())

	if upd["status"] != shared.JobPending || upd["run_at"] != at {
		t.Fatalf("обёрнутый перенос обязан работать как обычный, получено status=%v run_at=%v", upd["status"], upd["run_at"])
	}
}
