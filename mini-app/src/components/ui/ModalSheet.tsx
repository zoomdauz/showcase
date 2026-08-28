import {
	getTelegramMiniAppDisableModalSheetScrollLock,
	useTelegramSheetModalEffects,
} from '@/hooks/useTelegramSheetModal'
import { useEffect } from 'react'
import { Sheet, type SheetTweenConfig } from 'react-modal-sheet'

const SHEET_CONTAINER_STYLE = {
	maxHeight: 'calc(100dvh - var(--top-inset, 0px))',
} as const

/** Быстрее дефолта библиотеки (0.2), ease без «вязкости» после отпускания */
const DEFAULT_TWEEN: SheetTweenConfig = {
	duration: 0.15,
	ease: [0.22, 1, 0.36, 1],
}

/** Ниже дефолта 1200 — чаще срабатывает «щелчок» вниз */
const DEFAULT_DRAG_VELOCITY_THRESHOLD = 900

/** Ниже дефолта 0.6 — меньше нужно протащить, чтобы закрыть без флика */
const DEFAULT_DRAG_CLOSE_THRESHOLD = 0.52

export default function ModalSheet({
	header,
	content,
	contentClassName = 'px-4 pt-2 min-h-0',
	isOpen,
	onClose,
	avoidKeyboard = true,
	/** Несколько шитов (поиск + карточка товара): верхний слой — больший z-index */
	sheetZIndex = 50,
	tweenConfig: tweenConfigProp,
	dragVelocityThreshold = DEFAULT_DRAG_VELOCITY_THRESHOLD,
	dragCloseThreshold = DEFAULT_DRAG_CLOSE_THRESHOLD,
}: {
	header: React.ReactNode
	content: React.ReactNode
	contentClassName?: string
	isOpen: boolean
	onClose: () => void
	avoidKeyboard?: boolean
	sheetZIndex?: number
	tweenConfig?: Partial<SheetTweenConfig>
	dragVelocityThreshold?: number
	dragCloseThreshold?: number
}) {
	const tweenConfig: SheetTweenConfig = {
		...DEFAULT_TWEEN,
		...tweenConfigProp,
	}
	useTelegramSheetModalEffects(isOpen)

	const isTg = getTelegramMiniAppDisableModalSheetScrollLock()

	/**
	 * Telegram iOS WKWebView fires pointercancel after 2-3 pointermoves when
	 * touch-action allows native handling (disableScrollLocking disables
	 * react-aria's usePreventScroll). preventDefault on touchmove in capture
	 * phase stops the browser from claiming the gesture and lets react-modal-sheet
	 * own the drag-to-close.
	 *
	 * We resolve the *actual* scrollable element under the finger — the nearest
	 * scrollable ancestor inside the touched sheet — instead of a fixed selector:
	 * the product card nests its own scroller inside
	 * `.react-modal-sheet-content-scroller`, so the library scroller stays at
	 * scrollTop 0, and several sheets can be stacked (search + card). Rules:
	 *   - no scroller under the finger (indicator/header/footer/short content):
	 *     always prevent → the gesture becomes drag-to-close.
	 *   - inside a scroller: prevent only at the very top while pulling down
	 *     (the close gesture); otherwise let it scroll natively.
	 */
	useEffect(() => {
		if (!isOpen || !isTg) return

		let startY = 0
		let scroller: HTMLElement | null = null

		const getSheet = (target: EventTarget | null) =>
			target instanceof Element
				? target.closest<HTMLElement>('.react-modal-sheet-container')
				: null

		const findScroller = (from: Element, sheet: Element) => {
			let node: HTMLElement | null =
				from instanceof HTMLElement ? from : from.parentElement
			while (node && node !== sheet && sheet.contains(node)) {
				const { overflowY } = getComputedStyle(node)
				if (
					(overflowY === 'auto' || overflowY === 'scroll') &&
					node.scrollHeight > node.clientHeight
				) {
					return node
				}
				node = node.parentElement
			}
			return null
		}

		const onTouchStart = (e: TouchEvent) => {
			const sheet = getSheet(e.target)
			scroller = sheet ? findScroller(e.target as Element, sheet) : null
			startY = e.touches[0].clientY
		}

		const onTouchMove = (e: TouchEvent) => {
			if (!getSheet(e.target)) return

			// Вне скроллера (индикатор/header/footer/короткий контент) — скроллить
			// нечего, отдаём жест на drag-to-close.
			if (!scroller) {
				e.preventDefault()
				return
			}

			// На самом верху тянем вниз — это закрытие, а не скролл.
			const dy = e.touches[0].clientY - startY
			if (scroller.scrollTop <= 0 && dy > 0) {
				e.preventDefault()
			}
		}

		document.addEventListener('touchstart', onTouchStart, {
			capture: true,
			passive: true,
		})
		document.addEventListener('touchmove', onTouchMove, {
			capture: true,
			passive: false,
		})

		return () => {
			document.removeEventListener('touchstart', onTouchStart, {
				capture: true,
			})
			document.removeEventListener('touchmove', onTouchMove, {
				capture: true,
			})
		}
	}, [isOpen, isTg])

	return (
		<Sheet
			unstyled
			avoidKeyboard={avoidKeyboard}
			isOpen={isOpen}
			onClose={onClose}
			disableScrollLocking={isTg}
			tweenConfig={tweenConfig}
			dragVelocityThreshold={dragVelocityThreshold}
			dragCloseThreshold={dragCloseThreshold}
			style={{ zIndex: sheetZIndex }}
		>
			<Sheet.Container
				className='bg-background rounded-tl-2xl rounded-tr-2xl'
				style={SHEET_CONTAINER_STYLE}
			>
				<Sheet.DragIndicator
					unstyled={false}
					style={{
						width: '100%',
						justifyContent: 'center',
						position: 'absolute',
						top: -10,
					}}
				/>
				{header && <Sheet.Header className='px-4 pt-2'>{header}</Sheet.Header>}
				<Sheet.Content className={contentClassName}>{content}</Sheet.Content>
			</Sheet.Container>
			<Sheet.Backdrop
				unstyled={false}
				style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
			/>
		</Sheet>
	)
}
