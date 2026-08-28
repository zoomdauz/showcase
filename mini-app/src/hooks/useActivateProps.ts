import { KeyboardEvent, useMemo } from 'react'

/**
 * Возвращает набор пропсов для div'а с onClick, чтобы он стал клавиатурно
 * доступным (Enter/Space) и прошёл jsx-a11y rules.
 *
 * Не используем <button>, чтобы не ломать стилизацию HeroUI/Tailwind в местах,
 * где div'ы плотно завёрнуты в карточки/листы.
 */
export function useActivateProps(onClick: () => void) {
	return useMemo(
		() => ({
			role: 'button' as const,
			tabIndex: 0,
			onClick,
			onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault()
					onClick()
				}
			},
		}),
		[onClick],
	)
}
