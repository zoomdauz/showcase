import type { IAddress, IUser } from '@/types/types'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from './useAuthStore'
import { useCheckoutStore } from './useCheckoutStore'
import { useUIStore } from './useUIStore'

beforeEach(() => {
	localStorage.clear()
	useAuthStore.setState({
		user: null,
		telegram: null,
		addresses: [],
		access_token: null,
		refresh_token: null,
		isAuthenticated: false,
	})
	useCheckoutStore.setState({
		type: null,
		second_phone: null,
		terminal: null,
		address: null,
		cashback: null,
		items: [],
	})
	useUIStore.setState({
		checkoutResponse: null,
		promocode: null,
		to_the_door: null,
	})
})

describe('useAuthStore — logIn', () => {
	it('logIn выставляет токены и isAuthenticated=true', () => {
		useAuthStore.getState().logIn({
			access_token: 'a',
			refresh_token: 'r',
		})
		const s = useAuthStore.getState()
		expect(s.isAuthenticated).toBe(true)
		expect(s.access_token).toBe('a')
		expect(s.refresh_token).toBe('r')
	})

	it('logIn не трогает user/telegram/addresses (их сетят отдельно)', () => {
		useAuthStore.setState({
			user: { id: '1', name: 'A' } as IUser,
			addresses: [{ id: 'addr1' } as IAddress],
		})
		useAuthStore.getState().logIn({ access_token: 'a', refresh_token: 'r' })
		const s = useAuthStore.getState()
		expect(s.user).toEqual({ id: '1', name: 'A' })
		expect(s.addresses).toEqual([{ id: 'addr1' }])
	})
})

describe('useAuthStore — logOut', () => {
	it('сбрасывает токены, user и addresses, isAuthenticated=false', () => {
		useAuthStore.getState().logIn({ access_token: 'a', refresh_token: 'r' })
		useAuthStore.setState({
			user: { id: '1', name: 'A' } as IUser,
			addresses: [{ id: 'x' } as IAddress],
		})
		useAuthStore.getState().logOut()
		const s = useAuthStore.getState()
		expect(s.isAuthenticated).toBe(false)
		expect(s.access_token).toBeNull()
		expect(s.refresh_token).toBeNull()
		expect(s.user).toBeNull()
		expect(s.addresses).toEqual([])
	})

	it('очищает корзину (предотвращает leak между сессиями)', () => {
		useCheckoutStore.getState().addItem({
			cart_item_id: 'a',
			product_id: 'p',
			size_id: '',
			quantity: 1,
			modifiers: [],
			editable: true,
		})
		useAuthStore.getState().logOut()
		expect(useCheckoutStore.getState().items).toEqual([])
	})

	it('сбрасывает UI-стейт (checkoutResponse, promocode, to_the_door)', () => {
		useUIStore.setState({
			checkoutResponse: { summary: { total: 100 } } as never,
			promocode: 'PROMO10',
			to_the_door: true,
		})
		useAuthStore.getState().logOut()
		const ui = useUIStore.getState()
		expect(ui.checkoutResponse).toBeNull()
		expect(ui.promocode).toBeNull()
		expect(ui.to_the_door).toBeNull()
	})

	it('telegram-данные сохраняются (приходят из Telegram WebApp при каждом запуске)', () => {
		useAuthStore.setState({ telegram: { id: 42 } as never })
		useAuthStore.getState().logOut()
		expect(useAuthStore.getState().telegram).toEqual({ id: 42 })
	})
})

describe('useAuthStore — сеттеры', () => {
	it('setUser / setTelegram / setAddresses', () => {
		const s = useAuthStore.getState()
		s.setUser({ id: '1', name: 'A' } as IUser)
		s.setTelegram({ id: 7 } as never)
		s.setAddresses([{ id: 'x' } as IAddress])
		expect(useAuthStore.getState().user).toEqual({ id: '1', name: 'A' })
		expect(useAuthStore.getState().telegram).toEqual({ id: 7 })
		expect(useAuthStore.getState().addresses).toEqual([{ id: 'x' }])
	})
})

describe('useAuthStore — persist', () => {
	it('пишет в localStorage под ключом _zu с version=0', () => {
		useAuthStore.getState().logIn({ access_token: 'a', refresh_token: 'r' })
		const raw = localStorage.getItem('_zu')
		expect(raw).toBeTruthy()
		const parsed = JSON.parse(raw as string)
		expect(parsed.version).toBe(0)
		expect(parsed.state.access_token).toBe('a')
		expect(parsed.state.isAuthenticated).toBe(true)
	})
})
