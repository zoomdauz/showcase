/**
 * Тесты применения QR-контекста: филиал берётся только из data.terminals, корзина чистится
 * при смене филиала и остаётся при повторе того же, а метки t/b исчезают из адреса.
 * useData/useTelegram замоканы — хук проверяем без DataProvider и Telegram.
 */

import { DELIVERY, PICKUP } from '@/constants/constants'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCheckoutStore } from '@/stores/useCheckoutStore'
import { useUIStore } from '@/stores/useUIStore'
import { ICartItem, IData, ITerminal } from '@/types/types'
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEntryContext } from './useEntryContext'

const UUID = 'b258b49e-07ec-49b3-b600-1c3b4abd4e49'
const HEX = 'b258b49e07ec49b3b6001c3b4abd4e49'
const OTHER_UUID = '11111111-2222-3333-4444-555555555555'

let mockData: IData | null = null
let mockStartParam: string | undefined

vi.mock('@/contexts/DataContext', () => ({
	useData: () => ({ data: mockData }),
}))

vi.mock('@/hooks/useTelegram', () => ({
	useTelegram: () => ({
		tg: { initDataUnsafe: { start_param: mockStartParam } },
	}),
}))

const terminal = { id: UUID, name_ru: 'Филиал' } as ITerminal
const otherTerminal = { id: OTHER_UUID, name_ru: 'Другой' } as ITerminal

const makeData = (overrides: Partial<IData> = {}): IData =>
	({
		terminals: [terminal, otherTerminal],
		pickup_available: '1',
		delivery_available: '1',
		...overrides,
	}) as IData

const cartItem: ICartItem = {
	cart_item_id: '1',
	product_id: 'p1',
	size_id: '',
	quantity: 1,
	modifiers: [],
	editable: true,
}

const setUrl = (search: string) =>
	window.history.replaceState(null, '', `/${search}`)

beforeEach(() => {
	sessionStorage.clear()
	mockData = makeData()
	mockStartParam = undefined
	setUrl('')
	useCheckoutStore.setState({ type: null, terminal: null, items: [] })
	useAuthStore.setState({ isAuthenticated: false, addresses: [] })
	useUIStore.getState().closeModal()
})

describe('useEntryContext: самовывоз', () => {
	it('ставит тип и филиал из start_param', () => {
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		const state = useCheckoutStore.getState()
		expect(state.type).toBe(PICKUP)
		expect(state.terminal?.id).toBe(UUID)
	})

	it('чистит корзину при смене филиала', () => {
		useCheckoutStore.setState({ terminal: otherTerminal, items: [cartItem] })
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().items).toHaveLength(0)
	})

	it('не трогает корзину, если филиал тот же', () => {
		useCheckoutStore.setState({ terminal, items: [cartItem] })
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		const state = useCheckoutStore.getState()
		expect(state.items).toHaveLength(1)
		expect(state.type).toBe(PICKUP)
	})

	it('игнорирует филиал, которого нет в data.terminals', () => {
		mockStartParam = 'q_p_99999999999999999999999999999999'
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().type).toBeNull()
		expect(useCheckoutStore.getState().terminal).toBeNull()
	})

	it('игнорирует QR, если самовывоз выключен у тенанта', () => {
		mockData = makeData({ pickup_available: '0' })
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().terminal).toBeNull()
	})

	it('ждёт /get-data/: без терминалов ничего не применяет', () => {
		mockData = null
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().type).toBeNull()
	})
})

describe('useEntryContext: доставка', () => {
	it('ставит тип и открывает выбор адреса на карте', () => {
		mockStartParam = `q_d_${HEX}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().type).toBe(DELIVERY)
		expect(useCheckoutStore.getState().terminal).toBeNull()
		expect(useUIStore.getState().activeModal).toBe('location')
	})

	it('открывает список адресов авторизованному', () => {
		useAuthStore.setState({
			isAuthenticated: true,
			addresses: [{ id: '1' } as never],
		})
		mockStartParam = `q_d_${HEX}`
		renderHook(() => useEntryContext())

		expect(useUIStore.getState().activeModal).toBe('addressList')
	})

	it('не перебивает выбор языка', () => {
		useUIStore.getState().openModal('language')
		mockStartParam = `q_d_${HEX}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().type).toBe(DELIVERY)
		expect(useUIStore.getState().activeModal).toBe('language')
	})

	it('не перебивает выбор бренда, когда брендов несколько', () => {
		mockData = makeData({
			multi_brand: '1',
			brands: [
				{ id: 1, name: 'A', brand: 'A' },
				{ id: 2, name: 'B', brand: 'B' },
			],
		})
		useUIStore.getState().openModal('brands')
		mockStartParam = `q_d_${HEX}`
		renderHook(() => useEntryContext())

		expect(useUIStore.getState().activeModal).toBe('brands')
	})

	it('открывает выбор адреса поверх пустой модалки брендов (бренд один)', () => {
		// PublicLayout поднимает флаг brands и при одном бренде — BrandsComponent рендерит null.
		useUIStore.getState().openModal('brands')
		mockStartParam = `q_d_${HEX}`
		renderHook(() => useEntryContext())

		expect(useUIStore.getState().activeModal).toBe('location')
	})
})

describe('useEntryContext: источник query', () => {
	it('применяет ?t=&b= и убирает метки из адреса', () => {
		setUrl(`?t=pickup&b=${UUID}&utm_source=insta`)
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().terminal?.id).toBe(UUID)
		expect(window.location.search).toBe('?utm_source=insta')
	})

	it('не трогает чужой ?t= (QR стола)', () => {
		setUrl(`?t=${OTHER_UUID}`)
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().type).toBeNull()
		expect(window.location.search).toBe(`?t=${OTHER_UUID}`)
	})
})

describe('useEntryContext: повторное применение', () => {
	it('не навязывает филиал повторно в той же сессии', () => {
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		// клиент вручную переключился на другой филиал, дальше — reload mini-app
		useCheckoutStore.getState().setTerminal(otherTerminal)
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().terminal?.id).toBe(OTHER_UUID)
	})

	it('применяет другой QR в той же сессии', () => {
		mockStartParam = `q_p_${HEX}`
		renderHook(() => useEntryContext())

		mockStartParam = `q_p_${OTHER_UUID.replace(/-/g, '')}`
		renderHook(() => useEntryContext())

		expect(useCheckoutStore.getState().terminal?.id).toBe(OTHER_UUID)
	})
})
