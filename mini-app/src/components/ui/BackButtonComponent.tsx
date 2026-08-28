import { useTelegram } from '@/hooks/useTelegram'
import { Button } from '@heroui/react'
import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function BackButtonComponent() {
	const navigate = useNavigate()
	const { hapticFeedbackLight } = useTelegram()

	const handleClose = () => {
		hapticFeedbackLight?.()
		if (window.history.length > 1) {
			navigate(-1)
		} else {
			navigate('/')
		}
	}

	return (
		<Button
			size='lg'
			isIconOnly
			key='back-btn'
			onPress={handleClose}
			className='bg-transparent w-8 h-8 min-w-8 justify-start mr-1'
		>
			<ArrowLeft className='size-7' />
		</Button>
	)
}
