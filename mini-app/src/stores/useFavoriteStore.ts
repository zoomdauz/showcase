import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface IFavoriteStore {
	/** Список id избранных продуктов. Хранится массивом для совместимости с JSON-persist. */
	favorites: string[]
	addFavorite: (id: string) => void
	removeFavorite: (id: string) => void
	hasFavorite: (id: string) => boolean
	clearFavorites: () => void
}

type LegacyFavorite = { id: string; time?: number }
type LegacyState = { favorites?: Array<string | LegacyFavorite> }

export const useFavoriteStore = create<IFavoriteStore>()(
	persist(
		(set, get) => ({
			favorites: [],
			addFavorite: (id: string) =>
				set(state =>
					state.favorites.includes(id)
						? state
						: { favorites: [...state.favorites, id] }
				),
			removeFavorite: (id: string) =>
				set(state => ({
					favorites: state.favorites.filter(x => x !== id),
				})),
			hasFavorite: (id: string) => get().favorites.includes(id),
			clearFavorites: () => set({ favorites: [] }),
		}),
		{
			name: '_zf',
			version: 2,
			// v1: favorites: Array<{ id: string; time: number }>
			// v2: favorites: string[]
			migrate: (persistedState, version): IFavoriteStore => {
				const legacy = persistedState as LegacyState | undefined
				if (version < 2 && legacy?.favorites?.length) {
					const ids = legacy.favorites
						.map(f => (typeof f === 'string' ? f : f?.id))
						.filter((x): x is string => typeof x === 'string')
					return {
						...(persistedState as IFavoriteStore),
						favorites: Array.from(new Set(ids)),
					}
				}
				return persistedState as IFavoriteStore
			},
		}
	)
)

/**
 * O(1) Set избранных id для горячих компонентов (карточки меню).
 * Создаётся один раз на изменение списка и шарится между подписчиками.
 * Использовать вместо `useFavoriteStore(s => s.favorites)` там, где
 * нужно проверять `has(id)`.
 */
export const useFavoriteIdSet = (): ReadonlySet<string> => {
	const favorites = useFavoriteStore(s => s.favorites)
	return useMemo(() => new Set(favorites), [favorites])
}
