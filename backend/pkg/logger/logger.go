package logger

import (
	"context"
	"io"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/rs/zerolog"
	"github.com/rs/zerolog/log"
)

var (
	// globalLogger основной логгер приложения
	globalLogger zerolog.Logger
	// isInitialized флаг инициализации
	isInitialized bool
)

// Config конфигурация логгера
type Config struct {
	Level         zerolog.Level
	EnableConsole bool
	EnableFile    bool
	LogDir        string
	Service       string
	Version       string
}

// DefaultConfig конфигурация по умолчанию
func DefaultConfig() Config {
	return Config{
		Level:         zerolog.InfoLevel,
		EnableConsole: true,
		EnableFile:    true,
		LogDir:        "log",
		Service:       "zoomda",
		Version:       "1.0.0",
	}
}

// Init инициализирует логгер один раз при старте приложения
// ДОЛЖНА вызываться в main() перед запуском сервера
func Init(config ...Config) {
	if isInitialized {
		return // предотвращаем повторную инициализацию
	}

	var cfg Config
	if len(config) > 0 {
		cfg = config[0]
	} else {
		cfg = DefaultConfig()
	}

	// МАКСИМАЛЬНАЯ ПРОИЗВОДИТЕЛЬНОСТЬ: UNIX время
	zerolog.TimeFieldFormat = zerolog.TimeFormatUnix

	// Глобальные настройки для всех логгеров
	zerolog.SetGlobalLevel(cfg.Level)
	zerolog.DurationFieldUnit = time.Millisecond
	zerolog.DurationFieldInteger = true

	// Настройка выводов
	var writers []io.Writer

	// Console writer для development
	if cfg.EnableConsole {
		console := zerolog.ConsoleWriter{
			Out:        os.Stdout,
			TimeFormat: "15:04:05",
			NoColor:    false,
		}
		writers = append(writers, console)
	}

	// File writers для production. Файлы не пересекаются: app.log — info и warn (ход работы),
	// error.log — только error и выше (то, на что реагирует мониторинг). Раньше app.log писал
	// всё подряд и на уровне ErrorLevel был побайтовой копией error.log.
	if cfg.EnableFile {
		if err := os.MkdirAll(cfg.LogDir, 0755); err == nil {
			// Info и warn (для ELK stack)
			allFile, err := os.OpenFile(cfg.LogDir+"/app.log", os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
			if err == nil {
				writers = append(writers, &belowErrorWriter{file: allFile})
			}

			// Error логи отдельно для мониторинга
			errorFile, err := os.OpenFile(cfg.LogDir+"/error.log", os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
			if err == nil {
				errorWriter := &errorOnlyWriter{file: errorFile}
				writers = append(writers, errorWriter)
			}
		}
	}

	// Создание основного логгера
	var output io.Writer
	if len(writers) > 1 {
		output = zerolog.MultiLevelWriter(writers...)
	} else if len(writers) == 1 {
		output = writers[0]
	} else {
		output = os.Stdout
	}

	// Основной логгер с базовыми полями
	globalLogger = zerolog.New(output).With().
		Timestamp().
		Str("service", cfg.Service).
		Str("version", cfg.Version).
		Logger()

	// Устанавливаем как глобальный логгер zerolog
	log.Logger = globalLogger

	isInitialized = true
}

// belowErrorWriter записывает всё, что ниже error: info и warn. Ошибки в app.log не дублируются —
// они уходят в error.log своим writer'ом.
type belowErrorWriter struct {
	file *os.File
}

// Write вызывается, только если zerolog не смог определить уровень: пишем, чтобы запись не пропала.
func (w *belowErrorWriter) Write(p []byte) (n int, err error) {
	return w.file.Write(p)
}

func (w *belowErrorWriter) WriteLevel(level zerolog.Level, p []byte) (n int, err error) {
	if level < zerolog.ErrorLevel {
		return w.file.Write(p)
	}
	return len(p), nil
}

// errorOnlyWriter записывает только error и fatal логи
type errorOnlyWriter struct {
	file *os.File
}

func (w *errorOnlyWriter) Write(p []byte) (n int, err error) {
	return w.file.Write(p)
}

func (w *errorOnlyWriter) WriteLevel(level zerolog.Level, p []byte) (n int, err error) {
	if level >= zerolog.ErrorLevel {
		return w.file.Write(p)
	}
	return len(p), nil
}

// ===============================================
// БЫСТРЫЕ СТАТИЧЕСКИЕ МЕТОДЫ ЛОГИРОВАНИЯ
// ===============================================

// Info быстрое логирование info
func Info(msg string) {
	log.Info().Msg(msg)
}

// Warn быстрое логирование warning
func Warn(msg string) {
	log.Warn().Msg(msg)
}

// Error быстрое логирование ошибки
func Error(msg string) {
	log.Error().Msg(msg)
}

// Fatal быстрое логирование fatal (завершает приложение)
func Fatal(msg string) {
	log.Fatal().Msg(msg)
}

// Debug быстрое логирование debug
func Debug(msg string) {
	log.Debug().Msg(msg)
}

// ===============================================
// МЕТОДЫ С КОНТЕКСТОМ (АВТОМАТИЧЕСКИЙ TENANT)
// ===============================================

// InfoCtx логирует с автоматическим извлечением tenant
func InfoCtx(c *gin.Context, msg string) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Info().Msg(msg)
	} else {
		log.Info().Msg(msg)
	}
}

// WarnCtx логирует с автоматическим извлечением tenant
func WarnCtx(c *gin.Context, msg string) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Warn().Msg(msg)
	} else {
		log.Warn().Msg(msg)
	}
}

// ErrorCtx логирует ошибку с автоматическим извлечением tenant
func ErrorCtx(c *gin.Context, msg string) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Error().Msg(msg)
	} else {
		log.Error().Msg(msg)
	}
}

// ErrorWithErr логирует ошибку с error объектом
func ErrorWithErr(c *gin.Context, msg string, err error) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Error().Err(err).Msg(msg)
	} else {
		log.Error().Err(err).Msg(msg)
	}
}

// WarnWithErr логирует предупреждение с error объектом
func WarnWithErr(c *gin.Context, msg string, err error) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Warn().Err(err).Msg(msg)
	} else {
		log.Warn().Err(err).Msg(msg)
	}
}

// DebugCtx логирует debug с автоматическим извлечением tenant
func DebugCtx(c *gin.Context, msg string) {
	tenant := getTenant(c)
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Debug().Msg(msg)
	} else {
		log.Debug().Msg(msg)
	}
}

// ===============================================
// МЕТОДЫ ДЛЯ ГОРУТИН (БЕЗ GIN CONTEXT)
// ===============================================

// InfoTenant логирует info с указанным tenant
func InfoTenant(tenant, msg string) {
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Info().Msg(msg)
	} else {
		log.Info().Msg(msg)
	}
}

// ErrorTenant логирует ошибку с указанным tenant
func ErrorTenant(tenant, msg string, err error) {
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Error().Err(err).Msg(msg)
	} else {
		log.Error().Err(err).Msg(msg)
	}
}

// WarnTenant логирует предупреждение с указанным tenant
func WarnTenant(tenant, msg string, err error) {
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		logger.Warn().Err(err).Msg(msg)
	} else {
		log.Warn().Err(err).Msg(msg)
	}
}

// ===============================================
// CONTEXT-BASED LOGGING (ДЛЯ ГОРУТИН)
// ===============================================

// ToCtx добавляет логгер с tenant в context
func ToCtx(ctx context.Context, c *gin.Context) context.Context {
	logger := getLogger(c)
	return logger.WithContext(ctx)
}

// FromCtx извлекает логгер из context
func FromCtx(ctx context.Context) *zerolog.Logger {
	return zerolog.Ctx(ctx)
}

// InfoFromCtx логирует используя логгер из context
func InfoFromCtx(ctx context.Context, msg string) {
	FromCtx(ctx).Info().Msg(msg)
}

// ErrorFromCtx логирует ошибку используя логгер из context
func ErrorFromCtx(ctx context.Context, msg string, err error) {
	FromCtx(ctx).Error().Err(err).Msg(msg)
}

// ===============================================
// СТРУКТУРИРОВАННОЕ ЛОГИРОВАНИЕ
// ===============================================

// InfoFields логирует info с дополнительными полями
func InfoFields(c *gin.Context, msg string, fields map[string]interface{}) {
	tenant := getTenant(c)
	var event *zerolog.Event
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		event = logger.Info()
	} else {
		event = log.Info()
	}
	for k, v := range fields {
		addField(event, k, v)
	}
	event.Msg(msg)
}

// ErrorFields логирует ошибку с дополнительными полями
func ErrorFields(c *gin.Context, msg string, err error, fields map[string]interface{}) {
	tenant := getTenant(c)
	var event *zerolog.Event
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		event = logger.Error().Err(err)
	} else {
		event = log.Error().Err(err)
	}
	for k, v := range fields {
		addField(event, k, v)
	}
	event.Msg(msg)
}

// WarnFields логирует предупреждение с дополнительными полями
func WarnFields(c *gin.Context, msg string, err error, fields map[string]interface{}) {
	tenant := getTenant(c)
	var event *zerolog.Event
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		event = logger.Warn().Err(err)
	} else {
		event = log.Warn().Err(err)
	}
	for k, v := range fields {
		addField(event, k, v)
	}
	event.Msg(msg)
}

// WarnTenantFields — WarnFields для горутин, где gin.Context недоступен.
func WarnTenantFields(tenant, msg string, err error, fields map[string]interface{}) {
	var event *zerolog.Event
	if tenant != "" {
		logger := log.With().Str("tenant", tenant).Logger()
		event = logger.Warn().Err(err)
	} else {
		event = log.Warn().Err(err)
	}
	for k, v := range fields {
		addField(event, k, v)
	}
	event.Msg(msg)
}

// addField добавляет поле с автоматическим определением типа
func addField(event *zerolog.Event, key string, value interface{}) {
	switch v := value.(type) {
	case string:
		event.Str(key, v)
	case int:
		event.Int(key, v)
	case int64:
		event.Int64(key, v)
	case uint64:
		event.Uint64(key, v)
	case float64:
		event.Float64(key, v)
	case bool:
		event.Bool(key, v)
	case time.Duration:
		event.Dur(key, v)
	case error:
		event.Err(v)
	default:
		event.Interface(key, v)
	}
}

// ===============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ===============================================

// getLogger возвращает логгер с tenant из gin.Context
func getLogger(c *gin.Context) zerolog.Logger {
	if c == nil {
		return globalLogger
	}

	tenant := getTenant(c)
	if tenant == "" {
		return globalLogger
	}

	return globalLogger.With().Str("tenant", tenant).Logger()
}

// getTenant извлекает tenant из gin.Context
func getTenant(c *gin.Context) string {
	if c == nil {
		return ""
	}

	// Из middleware
	if tenant, exists := c.Get("tenant"); exists {
		if t, ok := tenant.(string); ok {
			return t
		}
	}

	// Из subdomain
	if host := c.Request.Host; host != "" {
		parts := strings.Split(host, ".")
		if len(parts) > 2 {
			return parts[0]
		}
	}

	return ""
}
