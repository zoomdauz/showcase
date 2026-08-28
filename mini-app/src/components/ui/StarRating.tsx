import { Star } from 'lucide-react'
import { useState } from 'react'

interface StarRatingProps {
	maxStars?: number
	size?: number
	value?: number
	onChange?: (rating: number) => void
}

const StarRating: React.FC<StarRatingProps> = ({
	maxStars = 5,
	size = 24,
	value = 0,
	onChange,
}) => {
	const [hover, setHover] = useState<number | null>(null)

	return (
		<div className='flex gap-2'>
			{Array.from({ length: maxStars }, (_, i) => i + 1).map(star => {
				const isFilled = hover !== null ? hover >= star : value >= star
				return (
					<Star
						key={star}
						className='cursor-pointer transition-colors'
						fill={isFilled ? '#facc15' : 'none'}
						stroke={isFilled ? '#facc15' : '#999999'}
						size={size}
						onMouseEnter={() => setHover(star)}
						onMouseLeave={() => setHover(null)}
						onClick={() => onChange?.(star)}
					/>
				)
			})}
		</div>
	)
}

export default StarRating
