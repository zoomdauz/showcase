'use strict'

// Префикс click-id в Telegram deep-link — совпадает с backend StartPayload ('z' + clickID).
const CLICK_ID_PREFIX = 'z'

// buildEntryUrl добавляет click-id в URL кнопки web_app, если бот открыт по рекламному deep-link
// (t.me/<bot>?start=z<clickId>). Наш payload всегда начинается с префикса 'z' — другие
// start-параметры не трогаем. mini-app читает ?z=<clickId> из location.search.
function buildEntryUrl(webAppUrl, startPayload) {
	if (!startPayload || !startPayload.startsWith(CLICK_ID_PREFIX)) {
		return webAppUrl
	}
	const clickId = startPayload.slice(CLICK_ID_PREFIX.length)
	if (!clickId) {
		return webAppUrl
	}
	const sep = webAppUrl.includes('?') ? '&' : '?'
	return `${webAppUrl}${sep}z=${encodeURIComponent(clickId)}`
}

module.exports = { buildEntryUrl }
