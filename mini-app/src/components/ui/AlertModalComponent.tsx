import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
} from '@heroui/react'
import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function AlertModalComponent({
	show,
	title,
	text,
	confirmBtnText,
	onCancel,
	onConfirm,
}: {
	show: boolean
	title: string
	text: string
	confirmBtnText: string
	onCancel?: () => void
	onConfirm?: () => void
}) {
	const { t } = useTranslation()
	return (
		<>
			<Modal
				classNames={{
					header: 'text-pretty tracking-tight',
					closeButton: 'text-2xl top-3 right-3',
				}}
				placement='bottom-center'
				isOpen={show}
				onClose={onCancel}
			>
				<ModalContent>
					<ModalBody>
						<div className='mt-4 px-4'>
							<h3 className='text-lg font-semibold text-foreground text-center mb-3'>
								{title}
							</h3>
							<div className='flex items-center'>
								<div className='mr-4'>
									<TriangleAlert size={32} color='red' />
								</div>

								<p className='text-foreground-500'>{text}</p>
							</div>
						</div>
					</ModalBody>
					<ModalFooter className='justify-center'>
						<div className='flex gap-3 pb-2'>
							<Button
								color='default'
								// variant='light'
								radius='full'
								onPress={onCancel}
							>
								{t('CANCEL')}
							</Button>
							<Button
								color='danger'
								// variant='light'
								radius='full'
								onPress={onConfirm}
							>
								{confirmBtnText}
							</Button>
						</div>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	)
}
