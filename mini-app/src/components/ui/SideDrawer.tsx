import { X } from 'lucide-react'
import {
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
	type TransitionEvent,
} from 'react'
import { createPortal } from 'react-dom'

const ANIM_MS = 220

type SideDrawerProps = {
	isOpen: boolean
	onOpenChange: (open: boolean) => void
	title: ReactNode
	children: (close: () => void) => ReactNode
	/** max width ~ HeroUI `size="sm"` */
	panelClassName?: string
}

function SideDrawerComponent({
	isOpen,
	onOpenChange,
	title,
	children,
	panelClassName = 'w-11/12',
}: SideDrawerProps) {
	const [inDom, setInDom] = useState(false)
	const [entered, setEntered] = useState(false)
	const closeFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null)

	const close = useCallback(() => onOpenChange(false), [onOpenChange])

	// Сброс до paint: иначе один кадр с isOpen=false и entered=true (залипание).
	// Намеренный setState — синхронный сброс перед следующим paint для exit-анимации.
	useLayoutEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		if (!isOpen) setEntered(false)
	}, [isOpen])

	useEffect(() => {
		if (!isOpen) return undefined
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setInDom(true)
		const id = requestAnimationFrame(() => {
			requestAnimationFrame(() => setEntered(true))
		})
		// const prevOverflow = document.body.style.overflow
		// document.body.style.overflow = 'hidden'
		return () => {
			cancelAnimationFrame(id)
			// document.body.style.overflow = prevOverflow
		}
	}, [isOpen])

	useEffect(() => {
		if (inDom && !isOpen && !entered) {
			if (closeFallbackRef.current) clearTimeout(closeFallbackRef.current)
			closeFallbackRef.current = setTimeout(() => {
				closeFallbackRef.current = null
				setInDom(false)
			}, ANIM_MS + 80)
			return () => {
				if (closeFallbackRef.current) {
					clearTimeout(closeFallbackRef.current)
					closeFallbackRef.current = null
				}
			}
		}
		return undefined
	}, [inDom, isOpen, entered])

	const onPanelTransitionEnd = useCallback(
		(e: TransitionEvent<HTMLElement>) => {
			if (e.target !== e.currentTarget || e.propertyName !== 'transform') return
			if (!isOpen && !entered) {
				if (closeFallbackRef.current) {
					clearTimeout(closeFallbackRef.current)
					closeFallbackRef.current = null
				}
				setInDom(false)
			}
		},
		[isOpen, entered]
	)

	useEffect(() => {
		if (!isOpen) return
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close()
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [isOpen, close])

	if (!inDom || typeof document === 'undefined') return null

	const node = (
		<div
			className='fixed inset-0 z-100 flex justify-end overflow-hidden'
			role='presentation'
		>
			<button
				type='button'
				tabIndex={-1}
				aria-hidden
				className='absolute inset-0 bg-black/60 z-9'
				style={{
					opacity: entered ? 1 : 0,
					transition: `opacity ${ANIM_MS}ms ease-out`,
				}}
				onClick={close}
			/>
			<aside
				className={`fixed-with-safe-area-top fixed right-0 bottom-0 z-10 flex flex-col bg-content1 shadow-sm rounded-l-2xl motion-reduce:transition-none overflow-y-auto ${panelClassName}`}
				style={{
					transform: entered ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
					transition: `transform ${ANIM_MS}ms cubic-bezier(0.32,0.72,0,1)`,
				}}
				onTransitionEnd={onPanelTransitionEnd}
				role='dialog'
				aria-modal='true'
			>
				<header className='flex shrink-0 items-start justify-between gap-3 border-b border-foreground-200 px-6 pb-3 pt-4'>
					<div className='text-pretty text-3xl font-bold tracking-tight'>
						{title}
					</div>
					<button
						type='button'
						aria-label='Close'
						className='-mr-1 -mt-1 rounded-full p-2 text-2xl hover:bg-foreground-100'
						onClick={close}
					>
						<X size={24} strokeWidth={1.5} />
					</button>
				</header>
				<div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-0'>
					{children(close)}
				</div>
			</aside>
		</div>
	)

	return createPortal(node, document.body)
}

export const SideDrawer = memo(SideDrawerComponent)
