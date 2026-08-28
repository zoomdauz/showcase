import { CircleAlert } from 'lucide-react'
import { FC } from 'react'
import { useTranslation } from 'react-i18next'

type ErrorProps = {
	error: string
}

const FormErrorComponent: FC<ErrorProps> = props => {
	const { t } = useTranslation()

	return props.error ? (
		<div className='rounded-lg bg-red-50 p-4 mb-4'>
			<div className='flex'>
				<div className='shrink-0'>
					<CircleAlert size={32} className='text-red-700' />
				</div>
				<div className='ml-3'>
					<h2 className='font-bold text-red-800'>{t('ERROR')}</h2>
					<div className='text-sm text-red-700'>{props.error}</div>
				</div>
			</div>
		</div>
	) : null
}

export default FormErrorComponent
