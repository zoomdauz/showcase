import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Маркетинговая атрибуция: стабильный visitor_id, который живёт до и после логина и связывает
// анонимные касания с аккаунтом на бэкенде. Отдельный persist-ключ `_zat` — существующие ключи
// (_zu/_zch/_zf/_zs/_zl) не трогаем.
interface AttributionState {
	visitor_id: string
	setVisitorId: (id: string) => void
}

export const useAttributionStore = create<AttributionState>()(
	persist(
		set => ({
			visitor_id: '',
			setVisitorId: id => set({ visitor_id: id }),
		}),
		{ name: '_zat' },
	),
)
