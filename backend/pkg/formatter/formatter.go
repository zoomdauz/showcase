package formatter

import "time"

type Formatter interface {
	FormatTimeNow(time time.Time) string
}
type ManagerFormatter struct{}

func NewFormatter() *ManagerFormatter {
	return &ManagerFormatter{}
}

func (m *ManagerFormatter) FormatTimeNow(time time.Time) string {
	return time.Format("2006-01-02 15:04:05")
}
