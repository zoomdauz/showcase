import { SYSTEM } from '@/constants/constants'
import { IAddress, ICheckoutRequest, IMenu, IStopList } from '@/types/types'
import api from './api'
import logger from './logger'

export const refreshToken = async (refreshToken: string) => {
	const res = await api.post(`/refresh/`, { system: SYSTEM, refreshToken })
	return res.data
}
export const fetchData = async () => {
	const res = await api.get(`/get-data/`)
	return res.data
}
export const fetchMenu = async (terminal_id: string | null = null) => {
	const res = await api.get<IMenu>(`/get-menu/`, {
		params: {
			terminal_id,
		},
	})
	return res.data
}
export const fetchStopList = async (id: string | null = null) => {
	const res = await api.get<IStopList[]>(`/get-stop-list/`, {
		params: {
			terminal_id: id,
		},
	})
	return res.data
}
export const fetchPromotions = async () => {
	const res = await api.get(`/get-news/`, { params: { system: SYSTEM } })
	return res.data
}
export const fetchPromotion = async (url: string | undefined) => {
	if (!url) {
		return null
	}

	try {
		const res = await api.get(`/get-news/url/`, {
			params: {
				url,
			},
		})
		return res.data
	} catch (error) {
		logger.error('Failed to fetch promotion:', error)
		throw new Error('Failed to fetch promotion data', { cause: error })
	}
}
export const fetchPage = async (url: string | null) => {
	if (!url) {
		return null
	}

	try {
		const res = await api.get(`/get-page/`, {
			params: {
				url,
			},
		})
		return res.data
	} catch (error) {
		logger.error('Failed to fetch page:', error)
		throw new Error('Failed to fetch page data', { cause: error })
	}
}
export const fetchCashback = async () => {
	const res = await api.get(`/get-balance/`, { params: { system: SYSTEM } })
	return res.data
}
export const fetchNotifications = async () => {
	const res = await api.get(`/get-notifications/`, {
		params: { system: SYSTEM },
	})
	return res.data
}
export const fetchAddress = async () => {
	const res = await api.get(`/get-addresses/`, { params: { system: SYSTEM } })
	return res.data
}
export const deleteAddress = async (id: number) => {
	const res = await api.delete(`/address/${id}/`, {
		params: { system: SYSTEM },
	})
	return res.data
}
export const fetchOrders = async (type: string) => {
	const res = await api.get(`/get-orders/${type}/`, {
		params: { system: SYSTEM },
	})
	return res.data
}
export const fetchOrder = async (id: number) => {
	const res = await api.get(`/orders/${id}/`)
	return res.data
}
export const sendFeedback = async (
	accountId: string,
	text: string,
	rating: number,
) => {
	const res = await api.post(`/send-push-feedback/`, {
		system: SYSTEM,
		accountId,
		text,
		rating,
	})
	return res.data
}

export const createOrderFeedback = async (data: {
	accountId: number
	orderId: number
	text: string
	rating: number
	result?: string
}) => {
	const res = await api.post(`/send-push-feedback/`, {
		system: SYSTEM,
		accountId: data.accountId,
		orderId: data.orderId,
		text: data.text,
		rating: data.rating,
		result: data.result || '',
	})
	return res.data
}
export const fetchAddressDetail = async (
	latitude: string,
	longitude: string,
	total: number,
	brand: string,
) => {
	const res = await api.get(`/get-available-terminal/`, {
		params: { latitude, longitude, total, system: SYSTEM, brand },
	})
	return res.data
}
export const addAddress = async (address: IAddress) => {
	const res = await api.post(`/address/`, address)
	return res.data
}
export const getCheckoutDetails = async (
	form: ICheckoutRequest,
	signal?: AbortSignal,
) => {
	const res = await api.post(`/checkout/`, form, { signal })
	return res.data
}

export interface ICreateOrderRequest {
	chatId: number
	isSelfService: boolean
	menuId: string | undefined
	terminalId: string | undefined
	name: string
	phone: string
	secondPhone: string
	regionId: number
	addressId: number | null | undefined
	commentary: string
	city: string
	street: string
	home: string
	entrance: string
	floor: string
	apartment: string
	point: string
	latitude: string
	longitude: string
	deliveryDate: null
	paymentTypeId: string
	cashback: number
	comment: string
	time: string
	system: string
	items: Array<{
		id: string
		sizeId: string | null
		amount: number
		modifiers: Array<{ id: string; quantity: number }>
	}>
	promocode: string
	to_the_door: boolean
	visitor_id?: string
}

export interface ICreateOrderResponse {
	id: number
	paymentUrl: string
}

export const createOrder = async (form: ICreateOrderRequest) => {
	const res = await api.post<ICreateOrderResponse>(`/create-order/`, form)
	return res.data
}

// Маркетинговая атрибуция: касание = визит с меткой. Клиент шлёт click_id (из Telegram
// start_param) ЛИБО сырые utm-метки (веб). Бэкенд резолвит, нормализует и связывает с visitor_id.
export interface IAttributionTouchRequest {
	visitor_id?: string
	click_id?: string
	platform?: string
	landing?: string
	referrer?: string
	utm_source?: string
	utm_medium?: string
	utm_campaign?: string
	utm_content?: string
	utm_term?: string
	utm_id?: string
	gclid?: string
	fbclid?: string
	ttclid?: string
	yclid?: string
	adset_id?: string
	ad_id?: string
}

export interface IAttributionTouchResponse {
	touch_id: number
	visitor_id: string
	source: string
	medium: string
	campaign: string
	landing: string
}

export const sendAttributionTouch = async (
	payload: IAttributionTouchRequest,
) => {
	const res = await api.post<IAttributionTouchResponse>(
		`/attribution/touch/`,
		payload,
	)
	return res.data
}

export interface IVacancy {
	id: number
	name_uz: string
	name_ru: string
	name_en: string
	employment_type: string
	requirements_uz: string
	requirements_ru: string
	requirements_en: string
	benefits_uz: string
	benefits_ru: string
	benefits_en: string
	notes_uz: string
	notes_ru: string
	notes_en: string
}

export const fetchVacancyList = async () => {
	const res = await api.get<IVacancy[]>(`/vacancies/`)
	return res.data
}

export const sendApplication = async (formData: FormData) => {
	const res = await api.post(`/application/`, formData, {
		headers: {
			'Content-Type': 'multipart/form-data',
		},
	})
	return res.data
}
