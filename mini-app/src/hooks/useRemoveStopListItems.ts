import { useData } from '@/contexts/DataContext'
import { useCheckoutStore } from '@/stores/useCheckoutStore'
import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'

/** Удаляет из корзины позиции, попавшие в стоп-лист (меню уже загружено). */
export function useRemoveStopListItems() {
	const { productsById } = useData()
	const { items, removeItem } = useCheckoutStore(
		useShallow(s => ({
			items: s.items,
			removeItem: s.removeItem,
		}))
	)

	useEffect(() => {
		if (productsById.size === 0) return

		const itemsToRemove = items.filter(item => {
			const product = productsById.get(item.product_id)
			return product?.in_stop_list
		})

		itemsToRemove.forEach(item => {
			removeItem(item.cart_item_id)
		})
	}, [items, productsById, removeItem])
}
