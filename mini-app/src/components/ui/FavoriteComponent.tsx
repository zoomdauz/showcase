import { Button } from '@heroui/react'
import { Heart } from 'lucide-react'

export default function FavoriteComponent({
	isFavorite,
	size = 'sm',
	onClick,
}: {
	isFavorite: boolean
	size?: 'sm' | 'md' | 'lg'
	onClick?: () => void
}) {
	return (
		<>
			<Button
				isIconOnly
				className='absolute top-4 left-4 bg-background shadow-sm'
				variant='solid'
				radius='full'
				color='default'
				onPress={onClick}
				size={size}
			>
				{
					<Heart
						size={size === 'sm' ? 16 : size === 'md' ? 20 : 24}
						className='text-danger'
						fill={isFavorite ? 'currentColor' : 'none'}
					/>
				}
			</Button>
		</>
	)
}
