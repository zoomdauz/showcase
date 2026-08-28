import { DELIVERY, PICKUP } from '@/constants/constants'
import { useData } from '@/contexts/DataContext'
import { useTelegram } from '@/hooks/useTelegram'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCheckoutStore } from '@/stores/useCheckoutStore'
import { useUIStore } from '@/stores/useUIStore'
import { IData } from '@/types/types'
import {
	IEntryContext,
	normalizeTerminalId,
	parseEntryContext,
} from '@/utils/entryContext'
import { useEffect, useRef } from 'react'

// Ключ sessionStorage (не localStorage — схему _zu/_zch/_zf/_zs/_zl не трогаем): живёт до закрытия
// mini-app. Один скан QR = одно применение, поэтому reload внутри той же сессии не перетирает
// филиал, выбранный руками после скана. Новый скан = новый запуск webview = применяем снова.
const APPLIED_KEY = '_zqr'

const readApplied = (): string | null => {
	try {
		return sessionStorage.getItem(APPLIED_KEY)
	} catch {
		return null // приватный режим webview — просто применим контекст ещё раз
	}
}

const markApplied = (key: string): void => {
	try {
		sessionStorage.setItem(APPLIED_KEY, key)
	} catch {
		// storage недоступен — не критично, поведение деградирует до применения на каждый заход
	}
}

// clearMarks убирает t/b из адреса: иначе reload страницы повторно навяжет филиал из QR.
const clearMarks = (): void => {
	const url = new URL(window.location.href)
	if (!url.searchParams.has('t') && !url.searchParams.has('b')) return
	url.searchParams.delete('t')
	url.searchParams.delete('b')
	window.history.replaceState(
		null,
		'',
		`${url.pathname}${url.search}${url.hash}`,
	)
}

const applyPickup = (ctx: IEntryContext, data: IData): void => {
	if (data.pickup_available !== '1') return

	const terminal = data.terminals.find(
		item => normalizeTerminalId(item.id) === ctx.terminal_id,
	)
	if (!terminal) return

	const state = useCheckoutStore.getState()
	if (state.terminal?.id !== terminal.id) {
		// Меню привязано к филиалу: позиции из чужого меню упадут на checkout — чистим корзину,
		// как это делает ручной выбор в PickupModalComponent.
		state.clearCart()
		state.setTerminal(terminal)
	}
	state.setType(PICKUP)
}

const applyDelivery = (data: IData): void => {
	if (data.delivery_available !== '1') return

	// Филиал доставки резолвит бэкенд по координатам адреса (fetchAddressDetail) — из QR его
	// не берём, только тип заказа и следующий шаг: выбрать адрес.
	useCheckoutStore.getState().setType(DELIVERY)

	// Экран может быть занят выбором языка или бренда на старте — их не перебиваем. Флаг брендов
	// PublicLayout поднимает и когда бренд один: BrandsComponent в этом случае рендерит null,
	// такая модалка ничего не показывает и открытию выбора адреса не мешает.
	const ui = useUIStore.getState()
	const hasBrandChoice = data.multi_brand === '1' && data.brands?.length > 0
	if (ui.activeModal === 'language') return
	if (ui.activeModal === 'brands' && hasBrandChoice) return

	const { isAuthenticated, addresses } = useAuthStore.getState()
	if (isAuthenticated && addresses.length > 0) ui.setOpenAddressListModal(true)
	else ui.setOpenLocationModal(true)
}

// useEntryContext применяет контекст входа по QR: тип заказа и филиал из Telegram start_param
// (t.me/<bot>/<app>?startapp=q_<p|d>_<uuid>) либо из ?t=&b= в URL. Один раз за загрузку,
// после того как приехал /get-data/ — филиал обязан существовать в data.terminals.
// Вызывать в layout (см. mini-app/CLAUDE.md про эффекты в layout).
export const useEntryContext = () => {
	const { tg } = useTelegram()
	const { data } = useData()
	const appliedRef = useRef(false)

	useEffect(() => {
		if (appliedRef.current || !data?.terminals?.length) return

		const ctx = parseEntryContext(
			tg?.initDataUnsafe?.start_param,
			window.location.search,
		)
		if (!ctx) return

		appliedRef.current = true
		clearMarks()

		const key = `${ctx.type}:${ctx.terminal_id}`
		if (readApplied() === key) return
		markApplied(key)

		if (ctx.type === PICKUP) applyPickup(ctx, data)
		else applyDelivery(data)
	}, [tg, data])
}
