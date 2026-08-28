package humanizer

import "regexp"

func GetFormattedPhoneNumber(phoneNumber string) string {
	if len(phoneNumber) == 0 {
		return ""
	}
	re := regexp.MustCompile(`[0-9]+`)

	digits := re.FindAllString(phoneNumber, -1)
	result := ""
	for _, digit := range digits {
		result += digit
	}
	return result
}
