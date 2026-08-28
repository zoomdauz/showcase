import logger from '@/utils/logger'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

// Типы на основе документации Telegram Mini Apps (Bot API 8.0+)
type Color = string // #RRGGBB или ключ (bg_color, secondary_bg_color и т.д.)

interface ThemeParams {
	bg_color?: Color
	secondary_bg_color?: Color
	text_color?: Color
	hint_color?: Color
	link_color?: Color
	button_color?: Color
	button_text_color?: Color
	header_bg_color?: Color
	accent_text_color?: Color
	section_bg_color?: Color
	section_header_text_color?: Color
	subtitle_text_color?: Color
	destructive_text_color?: Color
	section_separator_color?: Color
	bottom_bar_bg_color?: Color
}

interface WebAppUser {
	id: number
	is_bot?: boolean
	first_name: string
	last_name?: string
	username?: string
	language_code?: string
	is_premium?: boolean
	added_to_attachment_menu?: boolean
	allows_write_to_pm?: boolean
	photo_url?: string
}

interface WebAppChat {
	id: number
	type: 'group' | 'supergroup' | 'channel'
	title: string
	username?: string
	photo_url?: string
}

interface WebAppInitData {
	query_id?: string
	user?: WebAppUser
	receiver?: WebAppUser
	chat?: WebAppChat
	chat_type?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel'
	chat_instance?: string
	start_param?: string
	can_send_after?: number
	auth_date: number
	hash: string
}

interface BackButton {
	isVisible: boolean
	onClick(callback: () => void): BackButton
	offClick(callback: () => void): BackButton
	show(): BackButton
	hide(): BackButton
}

interface BottomButton {
	type: 'main' | 'secondary'
	text: string
	color: Color
	textColor: Color
	isVisible: boolean
	isActive: boolean
	hasShineEffect: boolean
	position?: 'left' | 'right' | 'top' | 'bottom' // Только для secondary
	isProgressVisible: boolean
	setText(text: string): BottomButton
	onClick(callback: () => void): BottomButton
	offClick(callback: () => void): BottomButton
	show(): BottomButton
	hide(): BottomButton
	enable(): BottomButton
	disable(): BottomButton
	showProgress(leaveActive?: boolean): BottomButton
	hideProgress(): BottomButton
	setParams(
		params: Partial<{
			text: string
			color: Color
			text_color: Color
			has_shine_effect: boolean
			position: 'left' | 'right' | 'top' | 'bottom'
			is_active: boolean
			is_visible: boolean
		}>
	): BottomButton
}

interface SettingsButton {
	isVisible: boolean
	onClick(callback: () => void): SettingsButton
	offClick(callback: () => void): SettingsButton
	show(): SettingsButton
	hide(): SettingsButton
}

interface HapticFeedback {
	impactOccurred(
		style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
	): HapticFeedback
	notificationOccurred(type: 'error' | 'success' | 'warning'): HapticFeedback
	selectionChanged(): HapticFeedback
}

interface CloudStorage {
	setItem(
		key: string,
		value: string,
		callback?: (error: string | null, result: boolean) => void
	): CloudStorage
	getItem(
		key: string,
		callback: (error: string | null, result: string | null) => void
	): CloudStorage
	getItems(
		keys: string[],
		callback: (error: string | null, result: Record<string, string>) => void
	): CloudStorage
	removeItem(
		key: string,
		callback?: (error: string | null, result: boolean) => void
	): CloudStorage
	removeItems(
		keys: string[],
		callback?: (error: string | null, result: boolean) => void
	): CloudStorage
	getKeys(
		callback: (error: string | null, result: string[]) => void
	): CloudStorage
}

interface BiometricManager {
	isInited: boolean
	isBiometricAvailable: boolean
	biometricType: 'finger' | 'face' | 'unknown'
	isAccessRequested: boolean
	isAccessGranted: boolean
	isBiometricTokenSaved: boolean
	deviceId: string
	init(callback?: () => void): BiometricManager
	requestAccess(
		params: { reason: string },
		callback: (error: string | null, granted: boolean) => void
	): BiometricManager
	authenticate(
		params: { reason: string },
		callback: (error: string | null, token: string | null) => void
	): BiometricManager
	updateBiometricToken(
		token: string,
		callback?: (error: string | null, updated: boolean) => void
	): BiometricManager
	openSettings(): BiometricManager
}

interface PopupParams {
	title?: string
	message: string
	buttons: Array<{
		id?: string
		type: 'default' | 'ok' | 'close' | 'cancel' | 'destructive'
		text?: string
	}>
}

interface ScanQrPopupParams {
	text?: string
}

interface InvoiceStatus {
	url: string
	status: 'paid' | 'cancelled' | 'failed' | 'pending'
}

interface WebApp {
	initData: string
	initDataUnsafe: WebAppInitData
	version: string
	platform: string
	colorScheme: 'light' | 'dark'
	themeParams: ThemeParams
	isExpanded: boolean
	viewportHeight: number
	viewportStableHeight: number
	isClosingConfirmationEnabled: boolean
	isVerticalSwipesEnabled: boolean
	headerColor: Color
	backgroundColor: Color
	bottomBarColor: Color
	isActive: boolean
	isFullscreen: boolean
	isOrientationLocked: boolean
	safeAreaInset: { top: number; right: number; bottom: number; left: number }
	contentSafeAreaInset: {
		top: number
		right: number
		bottom: number
		left: number
	}
	BackButton: BackButton
	MainButton: BottomButton
	SecondaryButton: BottomButton
	SettingsButton: SettingsButton
	HapticFeedback: HapticFeedback
	CloudStorage: CloudStorage
	BiometricManager: BiometricManager
	Accelerometer: {
		x: number
		y: number
		z: number
		start(): void
		stop(): void
	}
	DeviceOrientation: {
		alpha: number
		beta: number
		gamma: number
		start(): void
		stop(): void
	}
	Gyroscope: {
		x: number
		y: number
		z: number
		start(refreshRate?: number): void
		stop(): void
	}
	LocationManager: {
		locationData: { latitude: number; longitude: number }
		requestAccess(callback: (granted: boolean) => void): void
	}
	ready(): void
	expand(): void
	close(): void
	sendData(data: string): void
	switchInlineQuery(query: string, choose_chat_types?: string[]): void
	openLink(
		url: string,
		options?: { try_instant_view?: boolean; try_browser?: string }
	): void
	openTelegramLink(url: string): void
	openInvoice(url: string, callback?: (status: InvoiceStatus) => void): void
	showPopup(
		params: PopupParams,
		callback?: (buttonId: string | null) => void
	): void
	showAlert(message: string, callback?: () => void): void
	showConfirm(message: string, callback?: (confirmed: boolean) => void): void
	showScanQrPopup(
		params: ScanQrPopupParams,
		callback?: (text: string) => boolean
	): void
	closeScanQrPopup(): void
	readTextFromClipboard(callback?: (data: string | null) => void): void
	requestWriteAccess(callback?: (status: 'allowed' | 'cancelled') => void): void
	requestContact(callback?: (status: 'sent' | 'cancelled') => void): void
	invokeCustomMethod(
		method: string,
		params: Record<string, unknown>,
		callback?: (error: string | null, result: unknown) => void
	): void
	isVersionAtLeast(version: string): boolean
	setHeaderColor(color: Color): void
	setBackgroundColor(color: Color): void
	setBottomBarColor(color: Color): void
	enableClosingConfirmation(): void
	disableClosingConfirmation(): void
	enableVerticalSwipes(): void
	disableVerticalSwipes(): void
	requestFullscreen(): void
	exitFullscreen(): void
	lockOrientation(): void
	unlockOrientation(): void
	addToHomeScreen(): void
	checkHomeScreenStatus(
		callback: (status: 'unsupported' | 'unknown' | 'added' | 'missed') => void
	): void
	setEmojiStatus(emojiId: string, duration?: number): void
	requestEmojiStatusAccess(
		callback: (status: 'allowed' | 'cancelled') => void
	): void
	// PreparedInlineMessage — тип Telegram Bot API; полная схема не нужна
	// внутри mini-app, оставляем как unknown.
	shareMessage(message: unknown): void
	downloadFile(url: string): void
	onEvent(eventType: string, callback: (data?: unknown) => void): void
	offEvent(eventType: string, callback: (data?: unknown) => void): void
}

// События (типы обработчиков)
type EventHandlers = {
	activated: () => void
	deactivated: () => void
	themeChanged: () => void
	viewportChanged: (data: { isStateStable: boolean }) => void
	safeAreaChanged: () => void
	contentSafeAreaChanged: () => void
	fullscreenChanged: () => void
	fullscreenFailed: (error: string) => void
	mainButtonClicked: () => void
	secondaryButtonClicked: () => void
	backButtonClicked: () => void
	settingsButtonClicked: () => void
	invoiceClosed: (status: InvoiceStatus) => void
	popupClosed: (buttonId: string | null) => void
	qrTextReceived: (data: string) => void
	scanQrPopupClosed: () => void
	clipboardTextReceived: (data: string | null) => void
	writeAccessRequested: (status: 'allowed' | 'cancelled') => void
	contactRequested: (status: 'sent' | 'cancelled') => void
	biometricManagerUpdated: () => void
	homeScreenAdded: () => void
	homeScreenChecked: (status: string) => void
	emojiStatusSet: () => void
	emojiStatusFailed: (error: string) => void
	emojiStatusAccessRequested: (status: 'allowed' | 'cancelled') => void
	shareMessageSent: () => void
	shareMessageFailed: (error: string) => void
	fileDownloadRequested: (status: 'downloading' | 'cancelled') => void
	locationManagerUpdated: () => void
	locationRequested: (locationData: {
		latitude: number
		longitude: number
	}) => void
	accelerometerStarted: () => void
	accelerometerStopped: () => void
	accelerometerChanged: () => void
	accelerometerFailed: (error: string) => void
	deviceOrientationStarted: () => void
	deviceOrientationStopped: () => void
	deviceOrientationChanged: () => void
	deviceOrientationFailed: (error: string) => void
	gyroscopeStarted: () => void
	gyroscopeStopped: () => void
	gyroscopeChanged: () => void
	gyroscopeFailed: (error: string) => void
	// ... добавь другие события из docs, если нужно
}

const tg: WebApp | undefined =
	typeof window !== 'undefined'
		? (window.Telegram?.WebApp as WebApp)
		: undefined

export function useTelegram() {
	const [isBackShowing, setIsBackShowing] = useState(false)
	const eventHandlersRef = useRef<
		Partial<Record<keyof EventHandlers, ((data?: unknown) => void)[]>>
	>({})

	// Установка CSS переменных для safe area
	const setSafeAreaCSSVariables = useCallback(() => {
		if (tg && typeof document !== 'undefined') {
			const root = document.documentElement

			// Устанавливаем переменные safe area
			if (tg.safeAreaInset) {
				root.style.setProperty(
					'--tg-safe-area-inset-top',
					`${tg.safeAreaInset.top}px`
				)
				root.style.setProperty(
					'--tg-safe-area-inset-right',
					`${tg.safeAreaInset.right}px`
				)
				root.style.setProperty(
					'--tg-safe-area-inset-bottom',
					`${tg.safeAreaInset.bottom}px`
				)
				root.style.setProperty(
					'--tg-safe-area-inset-left',
					`${tg.safeAreaInset.left}px`
				)
			}

			// Устанавливаем переменные content safe area
			if (tg.contentSafeAreaInset) {
				root.style.setProperty(
					'--tg-content-safe-area-inset-top',
					`${tg.contentSafeAreaInset.top}px`
				)
				root.style.setProperty(
					'--tg-content-safe-area-inset-right',
					`${tg.contentSafeAreaInset.right}px`
				)
				root.style.setProperty(
					'--tg-content-safe-area-inset-bottom',
					`${tg.contentSafeAreaInset.bottom}px`
				)
				root.style.setProperty(
					'--tg-content-safe-area-inset-left',
					`${tg.contentSafeAreaInset.left}px`
				)
			}
		}
	}, [])

	// Инициализация
	const onReady = useCallback(() => {
		if (tg) {
			tg.ready()
			tg.expand()

			// enableClosingConfirmation — с Bot API 7.0+, оборачиваем в try-catch для версий 6.x
			try {
				if (typeof tg.enableClosingConfirmation === 'function') {
					tg.enableClosingConfirmation()
				}
			} catch {
				// Игнорируем — метод не поддерживается в старых версиях
			}

			// disableVerticalSwipes — с Bot API 7.7+, блокируем свайп вниз для закрытия
			try {
				if (typeof tg.disableVerticalSwipes === 'function') {
					tg.disableVerticalSwipes()
				}
			} catch {
				// Игнорируем — метод не поддерживается в старых версиях
			}

			// Fullscreen — только с Bot API 8.0+ и только на мобильных
			const isMobile =
				tg.platform === 'ios' || tg.platform?.startsWith('android')
			try {
				if (
					isMobile &&
					typeof tg.requestFullscreen === 'function' &&
					tg.isVersionAtLeast?.('8.0')
				) {
					tg.requestFullscreen()
				}
			} catch {
				// Игнорируем — метод не поддерживается в версии 6.x
			}

			// Устанавливаем CSS переменные после инициализации
			setSafeAreaCSSVariables()
		}
	}, [setSafeAreaCSSVariables])

	// Управление BackButton
	const showBackBtn = useCallback(
		(goBack: () => void) => {
			if (tg && !isBackShowing) {
				tg.BackButton.show()
				tg.BackButton.onClick(goBack)
				setIsBackShowing(true)
			}
		},
		[isBackShowing]
	)

	const hideBackBtn = useCallback(() => {
		if (tg) {
			tg.BackButton.hide()
			setIsBackShowing(false)
		}
	}, [])

	const onClose = useCallback(() => {
		if (tg) tg.close()
	}, [])

	// Хелперы для событий. Разные события Telegram имеют разные типы payload —
	// в EventHandlers сигнатуры точные, но к WebApp.onEvent/offEvent SDK
	// принимает универсальный (data?: unknown) — поэтому каст безопасен.
	type GenericTgHandler = (data?: unknown) => void

	const onEvent = useCallback(
		<T extends keyof EventHandlers>(
			eventType: T,
			callback: EventHandlers[T]
		) => {
			if (tg) {
				tg.onEvent(eventType, callback as GenericTgHandler)
				const handlers = eventHandlersRef.current
				handlers[eventType] = [
					...(handlers[eventType] || []),
					callback as GenericTgHandler,
				]
			}
		},
		[]
	)

	const offEvent = useCallback(
		<T extends keyof EventHandlers>(
			eventType: T,
			callback: EventHandlers[T]
		) => {
			if (tg) {
				tg.offEvent(eventType, callback as GenericTgHandler)
				const handlers = eventHandlersRef.current
				handlers[eventType] =
					handlers[eventType]?.filter(cb => cb !== callback) || []
			}
		},
		[]
	)

	const hapticFeedbackLight = useCallback(() => {
		if (tg) {
			tg.HapticFeedback.impactOccurred('light')
		}
	}, [])

	// Разрешение боту писать в личку. Без него не дойдут уведомления о статусе заказа тем, кто
	// открыл mini-app прямой ссылкой (t.me/<bot>/<app>) и ни разу не начинал чат с ботом.
	// Кто уже нажимал START (allows_write_to_pm), не тревожим. Метод с Bot API 6.9 —
	// в старых клиентах бросает, поэтому try/catch.
	const requestWriteAccess = useCallback(() => {
		if (!tg || tg.initDataUnsafe?.user?.allows_write_to_pm) return
		try {
			tg.requestWriteAccess()
		} catch (err: unknown) {
			logger.error('requestWriteAccess failed:', err)
		}
	}, [])

	// Подписка на изменения safe area
	useEffect(() => {
		if (tg) {
			// Устанавливаем CSS переменные при монтировании
			setSafeAreaCSSVariables()

			// Подписываемся на изменения safe area
			const handleSafeAreaChanged = () => setSafeAreaCSSVariables()
			const handleContentSafeAreaChanged = () => setSafeAreaCSSVariables()

			tg.onEvent('safeAreaChanged', handleSafeAreaChanged)
			tg.onEvent('contentSafeAreaChanged', handleContentSafeAreaChanged)

			return () => {
				tg.offEvent('safeAreaChanged', handleSafeAreaChanged)
				tg.offEvent('contentSafeAreaChanged', handleContentSafeAreaChanged)
			}
		}
	}, [setSafeAreaCSSVariables])

	// Очистка событий при unmount
	useEffect(() => {
		const handlers = eventHandlersRef.current
		return () => {
			if (tg) {
				Object.keys(handlers).forEach(eventType => {
					handlers[eventType as keyof EventHandlers]?.forEach(callback => {
						tg.offEvent(eventType, callback)
					})
				})
			}
		}
	}, [])

	const safeAreaTop =
		(tg?.safeAreaInset?.top ?? 0) + (tg?.contentSafeAreaInset?.top ?? 0)
	const safeAreaBottom =
		(tg?.safeAreaInset?.bottom ?? 0) + (tg?.contentSafeAreaInset?.bottom ?? 0)

	// Стабилизируем возвращаемый объект, чтобы потребители не ререндерились
	// при каждом рендере провайдера. Все колбэки уже useCallback'и, числа
	// safeArea* имеют стабильные значения между рендерами одной сессии.
	return useMemo(() => {
		if (!tg) {
			return {
				tg: undefined,
				safeAreaTop: 0,
				safeAreaBottom: 0,
				onReady,
				onClose,
				showBackBtn,
				hideBackBtn,
				onEvent,
				offEvent,
			}
		}
		return {
			tg,
			safeAreaTop,
			safeAreaBottom,
			onReady,
			onClose,
			showBackBtn,
			hideBackBtn,
			onEvent,
			offEvent,
			setSafeAreaCSSVariables,
			hapticFeedbackLight,
			requestWriteAccess,
		}
	}, [
		safeAreaTop,
		safeAreaBottom,
		onReady,
		onClose,
		showBackBtn,
		hideBackBtn,
		onEvent,
		offEvent,
		setSafeAreaCSSVariables,
		hapticFeedbackLight,
		requestWriteAccess,
	])
}
