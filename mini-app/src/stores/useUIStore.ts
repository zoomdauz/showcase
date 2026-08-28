import { ICheckoutResponse, IProduct } from '@/types/types'
import { create } from 'zustand'

/**
 * Ключи всех модальных окон. Только одна модалка может быть активной в каждый
 * момент времени — открытие новой автоматически закрывает предыдущую.
 *
 * Backward compatible: legacy `setOpenXxxModal(true|false)` работают как раньше,
 * под капотом маршрутизируются через `openModal(key)` / `closeModal()`.
 */
export type ModalKey =
	| 'auth'
	| 'brands'
	| 'language'
	| 'orderType'
	| 'addressList'
	| 'location'
	| 'pickup'
	| 'feedback'
	| 'product'
	| 'addressConfirm'
	| 'cart'
	| 'checkout'

interface IUIStore {
	// ───────── Новый единый API ─────────
	activeModal: ModalKey | null
	openModal: (key: ModalKey) => void
	closeModal: () => void
	/** Закрыть только если активна именно эта модалка (защита от race-conditions). */
	closeModalIf: (key: ModalKey) => void

	// ───────── Legacy API (booleans) — синхронизируются с activeModal ─────────
	openAuthModal: boolean
	setOpenAuthModal: (open: boolean) => void

	openBrandsModal: boolean
	setOpenBrandsModal: (open: boolean) => void

	openLanguageModal: boolean
	setOpenLanguageModal: (open: boolean) => void

	openOrderTypeModal: boolean
	setOpenOrderTypeModal: (open: boolean) => void

	openAddressListModal: boolean
	setOpenAddressListModal: (open: boolean) => void

	openLocationModal: boolean
	setOpenLocationModal: (open: boolean) => void

	openPickupModal: boolean
	setOpenPickupModal: (open: boolean) => void

	openFeedbackModal: boolean
	setOpenFeedbackModal: (open: boolean) => void

	openProductModal: boolean
	setOpenProductModal: (open: boolean) => void

	openAddressConfirmModal: boolean
	setOpenAddressConfirmModal: (open: boolean) => void

	openCartModal: boolean
	setOpenCartModal: (open: boolean) => void

	openCheckoutModal: boolean
	setOpenCheckoutModal: (open: boolean) => void

	// ───────── Прочее UI-состояние ─────────
	selectedProduct: IProduct | null
	setSelectedProduct: (product: IProduct | null) => void

	promocode: string | null
	setPromocode: (promocode: string | null) => void

	to_the_door: boolean | null
	setToTheDoor: (to_the_door: boolean | null) => void

	checkoutLoading: boolean
	setCheckoutLoading: (loading: boolean) => void

	checkoutResponse: ICheckoutResponse | null
	setCheckoutResponse: (response: ICheckoutResponse | null) => void
}

/** map ModalKey → имя legacy boolean-поля, чтобы синхронизировать в одном set(). */
const MODAL_FLAG: Record<ModalKey, keyof IUIStore> = {
	auth: 'openAuthModal',
	brands: 'openBrandsModal',
	language: 'openLanguageModal',
	orderType: 'openOrderTypeModal',
	addressList: 'openAddressListModal',
	location: 'openLocationModal',
	pickup: 'openPickupModal',
	feedback: 'openFeedbackModal',
	product: 'openProductModal',
	addressConfirm: 'openAddressConfirmModal',
	cart: 'openCartModal',
	checkout: 'openCheckoutModal',
}

const ALL_FALSE_FLAGS = Object.values(MODAL_FLAG).reduce(
	(acc, k) => {
		acc[k] = false
		return acc
	},
	{} as Record<keyof IUIStore, boolean>,
)

/** Открыть модалку: гасим все остальные booleans + ставим выбранный в true. */
const setActive =
	(key: ModalKey | null) =>
	(): Partial<IUIStore> => {
		if (key == null) {
			return { ...ALL_FALSE_FLAGS, activeModal: null } as Partial<IUIStore>
		}
		return {
			...ALL_FALSE_FLAGS,
			activeModal: key,
			[MODAL_FLAG[key]]: true,
		} as Partial<IUIStore>
	}

export const useUIStore = create<IUIStore>((set, get) => {
	/** Универсальный setOpenXxxModal: маршрутизируем через openModal/closeModalIf. */
	const makeLegacySetter =
		(key: ModalKey) =>
		(open: boolean) => {
			if (open) set(setActive(key))
			else if (get().activeModal === key) set(setActive(null))
		}

	return {
		activeModal: null,
		openModal: key => set(setActive(key)),
		closeModal: () => set(setActive(null)),
		closeModalIf: key => {
			if (get().activeModal === key) set(setActive(null))
		},

		openAuthModal: false,
		setOpenAuthModal: makeLegacySetter('auth'),

		openBrandsModal: false,
		setOpenBrandsModal: makeLegacySetter('brands'),

		openLanguageModal: false,
		setOpenLanguageModal: makeLegacySetter('language'),

		openOrderTypeModal: false,
		setOpenOrderTypeModal: makeLegacySetter('orderType'),

		openAddressListModal: false,
		setOpenAddressListModal: makeLegacySetter('addressList'),

		openLocationModal: false,
		setOpenLocationModal: makeLegacySetter('location'),

		openPickupModal: false,
		setOpenPickupModal: makeLegacySetter('pickup'),

		openFeedbackModal: false,
		setOpenFeedbackModal: makeLegacySetter('feedback'),

		openProductModal: false,
		setOpenProductModal: makeLegacySetter('product'),

		openAddressConfirmModal: false,
		setOpenAddressConfirmModal: makeLegacySetter('addressConfirm'),

		openCartModal: false,
		setOpenCartModal: makeLegacySetter('cart'),

		openCheckoutModal: false,
		setOpenCheckoutModal: makeLegacySetter('checkout'),

		selectedProduct: null,
		setSelectedProduct: product => set({ selectedProduct: product }),

		promocode: null,
		setPromocode: promocode => set({ promocode }),

		to_the_door: null,
		setToTheDoor: to_the_door => set({ to_the_door }),

		checkoutLoading: false,
		setCheckoutLoading: loading => set({ checkoutLoading: loading }),

		checkoutResponse: null,
		setCheckoutResponse: response => set({ checkoutResponse: response }),
	}
})

// ───────── Удобные селекторы для нового API ─────────

/**
 * Хук для проверки, открыта ли конкретная модалка. Шёлчно подписан только
 * на изменение этого ключа — никаких лишних рендеров.
 *
 * @example
 * const isAuthOpen = useIsModalOpen('auth')
 */
export const useIsModalOpen = (key: ModalKey): boolean =>
	useUIStore(s => s.activeModal === key)

/** Шорткат для `useUIStore(s => s.openModal)`. */
export const useOpenModal = () => useUIStore(s => s.openModal)
/** Шорткат для `useUIStore(s => s.closeModal)`. */
export const useCloseModal = () => useUIStore(s => s.closeModal)
