import type { ICartItem } from '@/types/types'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCheckoutStore } from './useCheckoutStore'

const makeItem = (
	cart_item_id: string,
	overrides: Partial<ICartItem> = {},
): ICartItem => ({
	cart_item_id,
	product_id: 'p1',
	size_id: '',
	quantity: 1,
	modifiers: [],
	editable: true,
	...overrides,
})

/**
 * Полный сброс стора между тестами + чистка persist (localStorage),
 * чтобы тесты не "наследовали" корзину друг у друга.
 */
beforeEach(() => {
	localStorage.clear()
	useCheckoutStore.setState({
		type: null,
		second_phone: null,
		terminal: null,
		address: null,
		cashback: null,
		items: [],
	})
})

describe('useCheckoutStore — items', () => {
	it('addItem добавляет в конец списка', () => {
		const { addItem } = useCheckoutStore.getState()
		addItem(makeItem('a'))
		addItem(makeItem('b'))
		expect(useCheckoutStore.getState().items.map(i => i.cart_item_id)).toEqual([
			'a',
			'b',
		])
	})

	it('addItem не дедуплицирует одинаковые cart_item_id (это ответственность вызывающего)', () => {
		const { addItem } = useCheckoutStore.getState()
		addItem(makeItem('a'))
		addItem(makeItem('a'))
		expect(useCheckoutStore.getState().items).toHaveLength(2)
	})

	it('updateItem меняет только quantity нужной позиции', () => {
		const { addItem, updateItem } = useCheckoutStore.getState()
		addItem(makeItem('a', { quantity: 1 }))
		addItem(makeItem('b', { quantity: 5 }))
		updateItem('a', 7)
		const items = useCheckoutStore.getState().items
		expect(items.find(i => i.cart_item_id === 'a')?.quantity).toBe(7)
		expect(items.find(i => i.cart_item_id === 'b')?.quantity).toBe(5)
	})

	it('updateItem на несуществующий id — no-op, остальные элементы не трогает', () => {
		const { addItem, updateItem } = useCheckoutStore.getState()
		addItem(makeItem('a', { quantity: 3 }))
		updateItem('ghost', 99)
		expect(useCheckoutStore.getState().items[0].quantity).toBe(3)
	})

	it('removeItem удаляет конкретную позицию по cart_item_id', () => {
		const { addItem, removeItem } = useCheckoutStore.getState()
		addItem(makeItem('a'))
		addItem(makeItem('b'))
		addItem(makeItem('c'))
		removeItem('b')
		expect(
			useCheckoutStore.getState().items.map(i => i.cart_item_id),
		).toEqual(['a', 'c'])
	})

	it('removeItem на несуществующий id — массив без изменений', () => {
		const { addItem, removeItem } = useCheckoutStore.getState()
		addItem(makeItem('a'))
		removeItem('ghost')
		expect(useCheckoutStore.getState().items).toHaveLength(1)
	})

	it('clearCart обнуляет items, не трогая type/address/terminal/cashback', () => {
		const { addItem, setType, setCashback, clearCart } =
			useCheckoutStore.getState()
		addItem(makeItem('a'))
		addItem(makeItem('b'))
		setType('DELIVERY')
		setCashback(500)
		clearCart()
		const s = useCheckoutStore.getState()
		expect(s.items).toEqual([])
		expect(s.type).toBe('DELIVERY')
		expect(s.cashback).toBe(500)
	})

	it('addItem сохраняет ссылочную независимость (новый массив, не мутация)', () => {
		const before = useCheckoutStore.getState().items
		useCheckoutStore.getState().addItem(makeItem('a'))
		const after = useCheckoutStore.getState().items
		expect(after).not.toBe(before) // нужна для useShallow / useSyncExternalStore
	})
})

describe('useCheckoutStore — мета (type/terminal/address/secondPhone/cashback)', () => {
	it('setType / setSecondPhone / setCashback устанавливают значение', () => {
		const { setType, setSecondPhone, setCashback } =
			useCheckoutStore.getState()
		setType('PICKUP')
		setSecondPhone('+998901112233')
		setCashback(1234)
		const s = useCheckoutStore.getState()
		expect(s.type).toBe('PICKUP')
		expect(s.second_phone).toBe('+998901112233')
		expect(s.cashback).toBe(1234)
	})

	it('setTerminal заменяет терминал целиком', () => {
		useCheckoutStore.setState({
			terminal: { id: 'old' } as never,
		})
		useCheckoutStore.getState().setTerminal({ id: 'new' } as never)
		expect(useCheckoutStore.getState().terminal).toEqual({ id: 'new' })
	})

	it('setAddress заменяет адрес целиком', () => {
		useCheckoutStore.getState().setAddress({ id: 'a1' } as never)
		expect(useCheckoutStore.getState().address).toEqual({ id: 'a1' })
	})
})

describe('useCheckoutStore — persist', () => {
	it('persist пишет в localStorage под ключом _zch', () => {
		useCheckoutStore.getState().setType('DELIVERY')
		useCheckoutStore.getState().addItem(makeItem('a'))
		const raw = localStorage.getItem('_zch')
		expect(raw).toBeTruthy()
		const parsed = JSON.parse(raw as string)
		expect(parsed.state.type).toBe('DELIVERY')
		expect(parsed.state.items).toHaveLength(1)
		expect(parsed.version).toBe(0)
	})
})
