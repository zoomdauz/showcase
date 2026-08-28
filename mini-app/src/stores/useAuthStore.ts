import { IAddress, ITelegramUser, IUser } from '@/types/types'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCheckoutStore } from './useCheckoutStore'
import { useUIStore } from './useUIStore'

interface AuthState {
	user: IUser | null
	telegram: ITelegramUser | null
	addresses: IAddress[] | []
	access_token: string | null
	refresh_token: string | null
	isAuthenticated: boolean
	setUser: (data: IUser | null) => void
	setTelegram: (data: ITelegramUser | null) => void
	setAddresses: (data: IAddress[] | []) => void
	logIn: (data: { access_token: string; refresh_token: string }) => void
	logOut: () => void
}

export const useAuthStore = create<AuthState>()(
	persist(
		set => ({
			user: null,
			telegram: null,
			addresses: [],
			access_token: null,
			refresh_token: null,
			isAuthenticated: false,
			setUser: data => {
				set(() => ({ user: data }))
			},
			setTelegram: data => {
				set(() => ({ telegram: data }))
			},
			setAddresses: data => {
				set(() => ({ addresses: data }))
			},
			logIn: data => {
				set(() => ({
					isAuthenticated: true,
					access_token: data.access_token,
					refresh_token: data.refresh_token,
				}))
			},
			logOut: () => {
				set(() => ({
					isAuthenticated: false,
					access_token: null,
					refresh_token: null,
					user: null,
					addresses: [],
				}))
				// Чистим связанный стейт, чтобы старые данные не утекали к новой сессии.
				const checkout = useCheckoutStore.getState()
				checkout.clearCart()
				const ui = useUIStore.getState()
				ui.setCheckoutResponse(null)
				ui.setPromocode(null)
				ui.setToTheDoor(null)
			},
		}),
		{
			name: '_zu',
			// version: 0 — дефолт, существующие пользователи не разлогиниваются.
			// При будущих breaking changes схемы инкрементировать version и
			// расширить migrate. Сейчас migrate-функция объявлена для типобезопасности
			// и как задел: при downgrade или corrupted state возвращаем дефолт.
			version: 0,
			migrate: (persistedState, version): AuthState => {
				if (version !== 0) {
					return {
						user: null,
						telegram: null,
						addresses: [],
						access_token: null,
						refresh_token: null,
						isAuthenticated: false,
					} as AuthState
				}
				return persistedState as AuthState
			},
		}
	)
)
