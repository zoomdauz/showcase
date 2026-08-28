import { cn } from '@heroui/react'
import { ReactNode, memo } from 'react'

interface Props {
	children: ReactNode
	onPress: () => void
	className?: string
	'aria-label'?: string
	disabled?: boolean
}

/**
 * Обёртка для интерактивных карточек/списков, где HeroUI Button сломал бы
 * стилизацию. Семантически — <button type="button">, но c reset-стилями
 * (`bg-transparent`, `text-inherit`, `text-left`), чтобы вписывалось
 * в произвольный layout.
 *
 * Не заменяет полноценный <Button> из @heroui — для loading/icon-slot
 * используй HeroUI Button.
 */
function PressableImpl({
	children,
	onPress,
	className,
	'aria-label': ariaLabel,
	disabled = false,
}: Props) {
	return (
		<button
			type='button'
			aria-label={ariaLabel}
			disabled={disabled}
			className={cn(
				'block w-full text-left bg-transparent text-inherit cursor-pointer',
				'p-0 m-0 border-0 appearance-none',
				disabled && 'pointer-events-none opacity-50',
				className,
			)}
			onClick={onPress}
		>
			{children}
		</button>
	)
}

export const Pressable = memo(PressableImpl)
Pressable.displayName = 'Pressable'
