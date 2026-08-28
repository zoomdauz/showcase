import { ORDER_TIME_ZONE } from '@/constants/config'
import { DELIVERY, LANGUAGES, PICKUP } from '@/constants/constants'
import { IDeliveryTariffs, IProduct } from '@/types/types'
import {
	CalendarDate,
	getDayOfWeek,
	now,
	Time,
	today,
} from '@internationalized/date'
import { format, parse, parseISO } from 'date-fns'
import DOMPurify from 'dompurify'
import { t } from 'i18next'
import { MapPin, PersonStanding } from 'lucide-react'
import { getCdnUrl } from './utils'

export const html2text = (html: string): string => html.replace(/<[^>]*>/g, '')

/** Санитизация HTML для безопасного рендера (защита от XSS) */
export const sanitizeHtml = (html: string): string =>
	typeof window !== 'undefined' ? DOMPurify.sanitize(html) : html
export const getLocaleContent = <T extends Record<string, unknown>>(
	data: T | null | undefined,
	key: string,
	locale: string
): string => {
	if (data == null) return ''
	const localizedKey = `${key}_${locale}` as keyof T
	const fallbackKey = `${key}_ru` as keyof T
	const localized = data[localizedKey]
	if (typeof localized === 'string' && localized !== '') return localized
	const fallback = data[fallbackKey]
	return typeof fallback === 'string' ? fallback : ''
}
type ImgFormat = 'avif' | 'webp'

/**
 * URL медиа с опциональным размером и форматом.
 * - `width` → `?w=<n>` (CDN ресайз)
 * - `format` → `?fmt=avif|webp` (CDN конвертация)
 * Если CDN не поддерживает параметр — он молча игнорируется и отдаст оригинал.
 */
export const getMediaUrl = (
	folder: string,
	file: string,
	width?: number,
	format?: ImgFormat
): string => {
	if (!file) return '/images/no-photo.png'
	const cdnUrl = getCdnUrl()
	const base = `${cdnUrl}/${folder}${file}`
	const params: string[] = []
	if (width != null) params.push(`w=${width}`)
	if (format != null) params.push(`fmt=${format}`)
	if (params.length === 0) return base
	const sep = base.includes('?') ? '&' : '?'
	return `${base}${sep}${params.join('&')}`
}

/** srcset для ретина: несколько размеров через запятую (400w, 800w). */
export const getMediaSrcSet = (
	folder: string,
	file: string,
	widths: number[] = [400, 800],
	format?: ImgFormat
): string => {
	if (!file) return ''
	return widths
		.map(w => `${getMediaUrl(folder, file, w, format)} ${w}w`)
		.join(', ')
}
export const getMediaContent = <T extends Record<string, unknown>>(
	data: T | null | undefined,
	key: string,
	locale: string,
	folder: string
): string => {
	const file = getLocaleContent(data, key, locale)
	return getMediaUrl(folder, file)
}
export const getLineText = (text: string) =>
	text.split('\n').map((line, inx) => <p key={inx}>{line}</p>)
export const getPriceFormatted = (price: number): string =>
	new Intl.NumberFormat('ru-RU').format(price || 0)
export const getProductPrice = (
	product: IProduct,
	quantity: number = 1
): string => {
	let prefix = ''
	let price = product.price
	if (product.sizes.length > 0) {
		price = product.sizes.find(size => size.is_default)?.price || 0
	}
	if (price == 0 && product.from_price > 0) {
		prefix = 'от '
		price = product.from_price
	}
	price *= quantity
	const formattedPrice = getPriceFormatted(price)
	return `${prefix} ${formattedPrice}`
}
export const arrayIncludes = (array: { id: string }[], value: string) =>
	array.some(item => item.id === value)

const isValidDate = (date: string | undefined) => date && date.trim() !== ''
export const dateTimeFormat = (date: string): string => {
	return isValidDate(date) ? format(parseISO(date), 'dd.MM.yyyy HH:mm') : '-'
}
export const dateFormat = (date: string): string => {
	return isValidDate(date) ? format(parseISO(date), 'dd.MM.yyyy') : '-'
}
export const timeFormat = (time: string): string => {
	return isValidDate(time)
		? format(parse(time, 'HH:mm:ss', new Date()), 'HH:mm')
		: '-'
}
const parseClockToMinutes = (value?: string): number | null => {
	if (!value) return null
	const [h, m] = value.split(':')
	const hours = Number(h)
	const minutes = Number(m ?? 0)
	if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
	return hours * 60 + minutes
}

const formatMinutesToClock = (total: number): string =>
	`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
		total % 60,
	).padStart(2, '0')}`

const minutesToTime = (total: number): Time =>
	new Time(Math.floor(total / 60), total % 60)

/**
 * Длительность филиала (`time`/`self_time`, формат `HH:MM:SS`) в минутах.
 * Возвращает null, если значение пустое/невалидное или ≤ 0 — вызывающий берёт дефолт.
 */
export const parseDurationToMinutes = (
	value?: string | null,
): number | null => {
	const total = parseClockToMinutes(value ?? undefined)
	return total != null && total > 0 ? total : null
}

/** Часы работы филиала: вс берётся из su_*, как это делает бэкенд (utils.IsTerminalOpen). */
export interface IBranchWorkingHours {
	openTime?: string
	closeTime?: string
	suOpenTime?: string
	suCloseTime?: string
}

interface PreOrderTimeParams {
	time: { hour: number; minute: number } | null | undefined
	date: CalendarDate | null | undefined
	/** Текущее время в зоне заказов, минут от полуночи (см. getOrderZoneNowMinutes). */
	nowMinutes: number
	leadMinutes: number
	hours: IBranchWorkingHours
}

const MINUTES_IN_DAY = 24 * 60

/** Текущее время в Asia/Tashkent (минут от полуночи) — время заказа живёт только в этой зоне. */
export const getOrderZoneNowMinutes = (): number => {
	const zoned = now(ORDER_TIME_ZONE)
	return zoned.hour * 60 + zoned.minute
}

/** Сегодняшняя дата в Asia/Tashkent — часовой пояс устройства на неё не влияет. */
export const getOrderZoneToday = (): CalendarDate => today(ORDER_TIME_ZONE)

/**
 * Рабочее окно филиала на выбранную дату в минутах от полуночи.
 * Воскресные часы берутся только когда заданы обе границы — как в utils.IsTerminalOpen.
 */
const getWorkingWindow = (
	date: CalendarDate | null | undefined,
	hours: IBranchWorkingHours,
): { open: number; close: number } | null => {
	const isSunday = date != null && getDayOfWeek(date, 'en-US') === 0
	const useSunday = isSunday && !!hours.suOpenTime && !!hours.suCloseTime
	const open = parseClockToMinutes(
		useSunday ? hours.suOpenTime : hours.openTime,
	)
	const close = parseClockToMinutes(
		useSunday ? hours.suCloseTime : hours.closeTime,
	)
	if (open == null || close == null) return null
	return { open, close }
}

/** Ночная смена (close < open) — окно переходит через полночь, как isTimeInRange на бэкенде. */
const isWithinWindow = (target: number, open: number, close: number): boolean =>
	open <= close
		? target >= open && target <= close
		: target >= open || target <= close

/**
 * Валидация времени предзаказа. Возвращает локализованную ошибку или null, если время валидно.
 * Блокирует время раньше открытия филиала, позже закрытия и время, до которого филиал не успевает:
 * «сейчас + lead-time филиала» считается в абсолютной шкале, поэтому переход через полночь
 * и предзаказ на другой день проверяются одним правилом.
 */
export const getPreOrderTimeError = (
	params: PreOrderTimeParams,
): string | null => {
	const { time, date, nowMinutes, leadMinutes, hours } = params
	const dayOffset = date != null ? date.compare(getOrderZoneToday()) : 0

	if (!time) {
		// Без времени бэкенд принимает заказ «на сейчас»: дата другого дня была бы молча потеряна.
		return dayOffset !== 0 ? t('PREORDER_TIME_REQUIRED') : null
	}

	const target = time.hour * 60 + time.minute
	const window = getWorkingWindow(date, hours)
	if (window && !isWithinWindow(target, window.open, window.close)) {
		return window.open <= window.close && target > window.close
			? t('PREORDER_TIME_AFTER_CLOSE', {
					time: formatMinutesToClock(window.close),
			  })
			: t('PREORDER_TIME_BEFORE_OPEN', {
					time: formatMinutesToClock(window.open),
			  })
	}

	const earliest = nowMinutes + leadMinutes
	if (dayOffset * MINUTES_IN_DAY + target < earliest) {
		// Заказ на сегодня уже не успеть ни к какому времени суток.
		if (dayOffset === 0 && earliest >= MINUTES_IN_DAY) {
			return t('PREORDER_TIME_NOT_TODAY')
		}
		return t('PREORDER_TIME_TOO_SOON', {
			time: formatMinutesToClock(earliest % MINUTES_IN_DAY),
		})
	}

	return null
}

/**
 * Границы для TimeInput на выбранную дату: снизу — открытие филиала и «сейчас + lead-time»
 * (только для сегодня), сверху — закрытие. Для ночной смены границы не выставляются:
 * одним интервалом окно через полночь не описать, его проверяет getPreOrderTimeError.
 */
export const getPreOrderTimeBounds = (params: {
	date: CalendarDate | null | undefined
	nowMinutes: number
	leadMinutes: number
	hours: IBranchWorkingHours
}): { minTime?: Time; maxTime?: Time } => {
	const { date, nowMinutes, leadMinutes, hours } = params
	const window = getWorkingWindow(date, hours)
	const isOvernight = window != null && window.open > window.close
	if (isOvernight) return {}

	const isToday = date == null || date.compare(getOrderZoneToday()) === 0
	let min = window?.open
	if (isToday) {
		const earliest = Math.min(nowMinutes + leadMinutes, MINUTES_IN_DAY - 1)
		min = min == null ? earliest : Math.max(min, earliest)
	}

	return {
		minTime: min != null ? minutesToTime(min) : undefined,
		maxTime: window != null ? minutesToTime(window.close) : undefined,
	}
}

export const currentLanguage = (locale: string): string => {
	const language = LANGUAGES.find(lang => lang.code === locale)
	return language?.label ?? ''
}
export const currentTheme = (theme: string | undefined): string => {
	const key = theme ? theme.toString().toUpperCase() : 'LIGHT'
	return t(`THEME_${key}`)
}

export const getTypeIcon = (type: string | null) => {
	if (type === DELIVERY) return <MapPin size={24} />
	if (type === PICKUP) return <PersonStanding size={24} />
	return ''
}

export const getTypeTitle = (type: string | null): string => {
	if (type === DELIVERY) return t('DELIVERY')
	if (type === PICKUP) return t('PICKUP')
	return t('SELECT_ORDER_TYPE')
}

const getBaseDeliveryPrice = (tariff: IDeliveryTariffs, distance: number) => {
	let deliveryPrice = tariff.base_price
	if (distance > tariff.min_distance_km) {
		deliveryPrice += (distance - tariff.min_distance_km) * tariff.price_per_km
	}
	return deliveryPrice
}
export const getDeliveryPrice = (
	tariffs: IDeliveryTariffs[],
	terminal: string,
	distance: number,
	total: number
) => {
	if (!tariffs) {
		return 0
	}
	distance = Math.round(distance / 1000)
	for (const tariff of tariffs) {
		if (terminal) {
			const terminalTariff = tariff.terminals.find(
				x => x.terminal_id === terminal
			)
			if (!terminalTariff) {
				continue
			}
		}
		const basePrice = getBaseDeliveryPrice(tariff, distance)

		switch (tariff.type) {
			case 'ORDER_SUM':
				for (const detail of tariff.detail) {
					if (
						total >= detail.order_price_from &&
						total < detail.order_price_to
					) {
						return detail.delivery_price
					}
				}
				return basePrice
			case 'DISTANCE_SUM':
				for (const detail of tariff.detail) {
					if (total >= detail.distance_from && total < detail.distance_to) {
						return detail.delivery_price
					}
				}
				return basePrice
			default:
				return basePrice
		}
	}
	return 0
}
