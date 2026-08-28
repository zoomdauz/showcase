import { beforeEach, describe, expect, it } from 'vitest'
import { useUIStore } from './useUIStore'

beforeEach(() => {
	useUIStore.setState({
		activeModal: null,
		openAuthModal: false,
		openBrandsModal: false,
		openLanguageModal: false,
		openOrderTypeModal: false,
		openAddressListModal: false,
		openLocationModal: false,
		openPickupModal: false,
		openFeedbackModal: false,
		openProductModal: false,
		openAddressConfirmModal: false,
		openCartModal: false,
		openCheckoutModal: false,
		selectedProduct: null,
		promocode: null,
		to_the_door: null,
		checkoutLoading: false,
		checkoutResponse: null,
	})
})

describe('useUIStore — новый activeModal API', () => {
	it('openModal ставит activeModal и синхронизирует boolean-флаг', () => {
		useUIStore.getState().openModal('product')
		const s = useUIStore.getState()
		expect(s.activeModal).toBe('product')
		expect(s.openProductModal).toBe(true)
	})

	it('повторный openModal закрывает предыдущую модалку (single-active гарантия)', () => {
		const { openModal } = useUIStore.getState()
		openModal('cart')
		openModal('checkout')
		const s = useUIStore.getState()
		expect(s.activeModal).toBe('checkout')
		expect(s.openCheckoutModal).toBe(true)
		expect(s.openCartModal).toBe(false) // <- ключевой инвариант
	})

	it('closeModal сбрасывает activeModal и все booleans', () => {
		const { openModal, closeModal } = useUIStore.getState()
		openModal('auth')
		closeModal()
		const s = useUIStore.getState()
		expect(s.activeModal).toBeNull()
		expect(s.openAuthModal).toBe(false)
	})
})

describe('useUIStore — legacy setOpenXxxModal API', () => {
	it('setOpenAuthModal(true) маршрутизируется в openModal("auth")', () => {
		useUIStore.getState().setOpenAuthModal(true)
		expect(useUIStore.getState().activeModal).toBe('auth')
		expect(useUIStore.getState().openAuthModal).toBe(true)
	})

	it('setOpenAuthModal(false) закрывает только если активна именно эта модалка', () => {
		const s = useUIStore.getState()
		s.setOpenAuthModal(true)
		s.setOpenCartModal(false) // не должно закрыть auth
		expect(useUIStore.getState().activeModal).toBe('auth')
		expect(useUIStore.getState().openAuthModal).toBe(true)
		s.setOpenAuthModal(false)
		expect(useUIStore.getState().activeModal).toBeNull()
	})

	it('одновременное открытие 3 модалок подряд — побеждает последняя', () => {
		const s = useUIStore.getState()
		s.setOpenLanguageModal(true)
		s.setOpenBrandsModal(true)
		s.setOpenAddressConfirmModal(true)
		const after = useUIStore.getState()
		expect(after.activeModal).toBe('addressConfirm')
		expect(after.openLanguageModal).toBe(false)
		expect(after.openBrandsModal).toBe(false)
		expect(after.openAddressConfirmModal).toBe(true)
	})
})

describe('useUIStore — closeModalIf', () => {
	it('закрывает только если ключ совпадает', () => {
		const { openModal, closeModalIf } = useUIStore.getState()
		openModal('product')
		closeModalIf('cart') // не закрывает чужое
		expect(useUIStore.getState().activeModal).toBe('product')
		closeModalIf('product')
		expect(useUIStore.getState().activeModal).toBeNull()
	})
})

describe('useUIStore — прочие поля', () => {
	it('selectedProduct/promocode/checkoutLoading независимы от модалок', () => {
		const s = useUIStore.getState()
		s.setSelectedProduct({ id: '1' } as never)
		s.setPromocode('SALE')
		s.setCheckoutLoading(true)
		s.setToTheDoor(false)
		const after = useUIStore.getState()
		expect(after.selectedProduct).toEqual({ id: '1' })
		expect(after.promocode).toBe('SALE')
		expect(after.checkoutLoading).toBe(true)
		expect(after.to_the_door).toBe(false)
	})
})
