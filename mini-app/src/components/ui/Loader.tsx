import { Spinner } from '@heroui/react'
import { useTranslation } from 'react-i18next'

function Loader() {
	const { t } = useTranslation()

	return (
		<div className='flex w-full items-center justify-center h-[calc(100vh-200px)]'>
			<Spinner color='primary' size='lg' label={t('LOADING')} />
		</div>
	)
}

export default Loader
