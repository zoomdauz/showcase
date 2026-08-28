import { memo, type CSSProperties } from 'react'

interface SkeletonProps {
	className?: string
	width?: number | string
	height?: number | string
	rounded?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
	style?: CSSProperties
	'aria-label'?: string
}

const roundedMap = {
	none: '',
	sm: 'rounded-sm',
	md: 'rounded-md',
	lg: 'rounded-lg',
	xl: 'rounded-xl',
	full: 'rounded-full',
} as const

function SkeletonImpl({
	className = '',
	width,
	height,
	rounded = 'md',
	style,
	'aria-label': ariaLabel = 'Loading',
}: SkeletonProps) {
	const computedStyle: CSSProperties = {
		width: typeof width === 'number' ? `${width}px` : width,
		height: typeof height === 'number' ? `${height}px` : height,
		...style,
	}
	return (
		<span
			role='status'
			aria-busy='true'
			aria-live='polite'
			aria-label={ariaLabel}
			className={`block skeleton-shimmer ${roundedMap[rounded]} ${className}`}
			style={computedStyle}
		/>
	)
}

export const Skeleton = memo(SkeletonImpl)

interface SkeletonGroupProps {
	count: number
	className?: string
	itemClassName?: string
	itemHeight?: number | string
	rounded?: SkeletonProps['rounded']
}

/** Удобная обёртка: список одинаковых скелетов с общим контейнером. */
function SkeletonGroupImpl({
	count,
	className = 'flex flex-col gap-2',
	itemClassName,
	itemHeight = 24,
	rounded = 'md',
}: SkeletonGroupProps) {
	return (
		<div className={className}>
			{Array.from({ length: count }, (_, i) => (
				<Skeleton
					key={i}
					height={itemHeight}
					rounded={rounded}
					className={itemClassName}
				/>
			))}
		</div>
	)
}

export const SkeletonGroup = memo(SkeletonGroupImpl)
