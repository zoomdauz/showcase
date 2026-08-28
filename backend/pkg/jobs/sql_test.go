package jobs

import (
	"strings"
	"testing"
	"time"

	shared "zoomda/pkg/shared/models"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/schema"
)

// dryRun — соединение без подключения к БД: нужно только для проверки формы SQL.
func dryRun(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(postgres.Open("host=localhost user=x dbname=x"), &gorm.Config{
		DryRun:               true,
		DisableAutomaticPing: true,
		NamingStrategy:       schema.NamingStrategy{SingularTable: true},
	})
	if err != nil {
		t.Fatalf("не удалось собрать dry-run соединение: %v", err)
	}
	return db
}

func TestAdvanceUpsertSQL(t *testing.T) {
	sched = newScheduler(dryRun(t))
	defer func() { sched = nil }()

	at := time.Now().Add(time.Hour)
	stmt := sched.sharedDb.Session(&gorm.Session{DryRun: true})

	r := row("demo", "stoplist.expire", "", "", at)
	sql := stmt.ToSQL(func(tx *gorm.DB) *gorm.DB {
		return tx.Clauses(advanceConflict(at)).Create(&r)
	})

	for _, want := range []string{
		`INSERT INTO "job_queue"`,
		`ON CONFLICT ("tenant","kind","key") DO UPDATE SET`,
		`WHERE job_queue.status <> `,
	} {
		if !strings.Contains(sql, want) {
			t.Fatalf("в SQL апсерта нет %q:\n%s", want, sql)
		}
	}

	// Правило «побеждает раннее» держится именно на этом условии: без него более поздний
	// срок затирал бы уже назначенный ранний подъём.
	if !strings.Contains(sql, `job_queue.run_at > `) {
		t.Fatalf("условие «двигаем только ближе» потеряно:\n%s", sql)
	}
}

func TestCancelSQLQuotesKeyColumn(t *testing.T) {
	sched = newScheduler(dryRun(t))
	defer func() { sched = nil }()

	sql := sched.sharedDb.Session(&gorm.Session{DryRun: true}).ToSQL(func(tx *gorm.DB) *gorm.DB {
		return tx.Model(&shared.JobQueue{}).
			Where(`tenant = ? AND kind = ? AND "key" = ?`, "demo", "k", "1").
			Updates(map[string]interface{}{"status": "cancelled"})
	})

	if !strings.Contains(sql, `UPDATE "job_queue"`) {
		t.Fatalf("отмена обязана бить в job_queue:\n%s", sql)
	}
}
