import { IAddress, ICartItem, ITerminal } from '@/types/types'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface CheckoutState {
	type: string | null
	second_phone: string | null
	address: IAddress | null
	terminal: ITerminal | null
	cashback: number | null

	setType: (data: string) => void
	setTerminal: (data: ITerminal) => void
	setAddress: (data: IAddress) => void
	setSecondPhone: (data: string) => void
	setCashback: (data: number) => void

	items: ICartItem[]
	addItem: (item: ICartItem) => void
	removeItem: (id: string) => void
	updateItem: (id: string, quantity: number) => void
	clearCart: () => void
}

export const useCheckoutStore = create<CheckoutState>()(
	persist(
		set => ({
			type: null,
			second_phone: null,
			terminal: null,
			address: null,
			cashback: null,
			items: [],

			setType: data => {
				set(() => ({ type: data }))
			},
			setSecondPhone: data => {
				set(() => ({ second_phone: data }))
			},
			setAddress: data => {
				set(() => ({ address: data }))
			},
			setTerminal: data => {
				set(() => ({ terminal: data }))
			},
			setCashback: data => {
				set(() => ({ cashback: data }))
			},
			addItem: (item: ICartItem) => {
				set(state => {
					const newItems = [...state.items, item]
					return { items: newItems }
				})
			},
			removeItem: (id: string) => {
				set(state => {
					const newItems = state.items.filter(item => item.cart_item_id !== id)

					return { items: newItems }
				})
			},
			updateItem: (id: string, quantity: number) => {
				set(state => {
					const updatedItems = state.items.map(item =>
						item.cart_item_id === id ? { ...item, quantity } : item
					)

					return { items: updatedItems }
				})
			},
			clearCart: () => {
				set({ items: [] })
			},
		}),
		{
			name: '_zch',
			version: 0,
			migrate: (persistedState, version): CheckoutState => {
				if (version !== 0) {
					return {
						type: null,
						second_phone: null,
						terminal: null,
						address: null,
						cashback: null,
						items: [],
					} as CheckoutState
				}
				return persistedState as CheckoutState
			},
		}
	)
)
