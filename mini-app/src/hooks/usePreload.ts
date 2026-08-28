import { useEffect, useMemo, type DependencyList } from 'react'

type PreloadFn = () => Promise<unknown>

interface IdleDeadline {
	didTimeout: boolean
	timeRemaining(): number
}
type IdleHandle = number
type RIC = (cb: (deadline: IdleDeadline) => void, opts?: { timeout?: number }) => IdleHandle
type CIC = (handle: IdleHandle) => void

const ric: RIC =
	typeof window !== 'undefined' && 'requestIdleCallback' in window
		? (window as unknown as { requestIdleCallback: RIC }).requestIdleCallback
		: ((cb, opts) => window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 0 }), opts?.timeout ?? 1) as unknown as IdleHandle)

const cic: CIC =
	typeof window !== 'undefined' && 'cancelIdleCallback' in window
		? (window as unknown as { cancelIdleCallback: CIC }).cancelIdleCallback
		: (handle => window.clearTimeout(handle as unknown as number))

/**
 * Запускает один или несколько preload'ов когда браузер свободен
 * (`requestIdleCallback`). Безопасно для SSR и без RIC (fallback — setTimeout).
 *
 * @example
 *   usePreloadOnIdle([AuthModal.preload, CartPage.preload])
 */
export function usePreloadOnIdle(
	preloads: PreloadFn[],
	deps: DependencyList = [],
	options: { timeout?: number; enabled?: boolean } = {},
): void {
	const { timeout = 2000, enabled = true } = options

	useEffect(() => {
		if (!enabled || preloads.length === 0) return
		const handle = ric(
			() => {
				for (const p of preloads) {
					try {
						void p()
					} catch {
						/* свопаем — не блокируем UI */
					}
				}
			},
			{ timeout },
		)
		return () => cic(handle)
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [enabled, ...deps])
}

/**
 * Возвращает обработчики `onPointerDown` / `onPointerEnter` / `onFocus`,
 * которые запускают preload по первому намерению пользователя
 * взаимодействовать с элементом. Идемпотентно благодаря `lazyWithPreload`.
 *
 * @example
 *   const intent = usePreloadOnIntent(AuthModal.preload)
 *   <button {...intent} onClick={open}>Войти</button>
 */
export function usePreloadOnIntent(preload: PreloadFn) {
	return useMemo(
		() => ({
			onPointerDown: () => {
				void preload()
			},
			onPointerEnter: () => {
				void preload()
			},
			onFocus: () => {
				void preload()
			},
		}),
		[preload],
	)
}
