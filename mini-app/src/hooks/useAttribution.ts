import { useTelegram } from '@/hooks/useTelegram'
import { useAttributionStore } from '@/stores/useAttributionStore'
import logger from '@/utils/logger'
import {
	IAttributionTouchRequest,
	sendAttributionTouch,
} from '@/utils/requests'
import { useEffect, useRef } from 'react'

// Префикс click-id в Telegram deep-link (start=/startapp=) — совпадает с backend StartPayload.
const CLICK_ID_PREFIX = 'z'

const generateVisitorId = (): string => {
	if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
		return crypto.randomUUID()
	}
	return `v${Date.now()}${Math.random().toString(36).slice(2)}`
}

// readMarks достаёт сырые utm-метки из URL (веб-заход). null — если меток нет.
const readMarks = (): IAttributionTouchRequest | null => {
	const q = new URLSearchParams(window.location.search)
	const marks: IAttributionTouchRequest = {
		utm_source: q.get('utm_source') || undefined,
		utm_medium: q.get('utm_medium') || undefined,
		utm_campaign: q.get('utm_campaign') || undefined,
		utm_content: q.get('utm_content') || undefined,
		utm_term: q.get('utm_term') || undefined,
		utm_id: q.get('utm_id') || undefined,
		gclid: q.get('gclid') || undefined,
		fbclid: q.get('fbclid') || undefined,
		ttclid: q.get('ttclid') || undefined,
		yclid: q.get('yclid') || undefined,
		adset_id: q.get('adset_id') || undefined,
		ad_id: q.get('ad_id') || undefined,
	}
	return Object.values(marks).some(Boolean) ? marks : null
}

// useAttribution один раз за монтирование ловит рекламную метку (click_id из Telegram start_param
// или utm из URL) и шлёт касание на бэкенд, фиксируя стабильный visitor_id. Fire-and-forget:
// ошибки не блокируют приложение. Вызывать в layout (см. mini-app/CLAUDE.md про эффекты в layout).
export const useAttribution = () => {
	const { tg } = useTelegram()
	const visitorId = useAttributionStore(s => s.visitor_id)
	const setVisitorId = useAttributionStore(s => s.setVisitorId)
	const sentRef = useRef(false)

	useEffect(() => {
		if (sentRef.current) return

		// click-id из Telegram start_param (startapp=z<clickId>, снимаем префикс) ЛИБО из
		// ?z=<clickId> в URL (кнопка бота и веб-fallback бэкенда — там click-id уже без префикса).
		const startParam = tg?.initDataUnsafe?.start_param
		const fromStartParam =
			startParam && startParam.startsWith(CLICK_ID_PREFIX)
				? startParam.slice(CLICK_ID_PREFIX.length)
				: undefined
		const fromUrl =
			new URLSearchParams(window.location.search).get('z') || undefined
		const clickId = fromStartParam || fromUrl

		const marks = clickId ? null : readMarks()
		if (!clickId && !marks) return

		sentRef.current = true

		const vid = visitorId || generateVisitorId()
		if (!visitorId) setVisitorId(vid)

		const payload: IAttributionTouchRequest = {
			visitor_id: vid,
			platform: 'TELEGRAM',
			landing: window.location.pathname,
			referrer: document.referrer || undefined,
			...(clickId ? { click_id: clickId } : marks),
		}

		sendAttributionTouch(payload)
			.then(res => {
				if (res?.visitor_id && res.visitor_id !== vid) {
					setVisitorId(res.visitor_id)
				}
			})
			.catch((err: unknown) => logger.error('attribution touch failed', err))
	}, [tg, visitorId, setVisitorId])
}
