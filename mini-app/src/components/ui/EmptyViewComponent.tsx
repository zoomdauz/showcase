import { sanitizeHtml } from '@/utils/helpers'
import type { ReactNode } from 'react'

export default function EmptyViewComponent({
	title,
	text,
	icon,
}: {
	title: string
	text: string
	/** Если передан — вместо дефолтной картинки корзины */
	icon?: ReactNode
}) {
	return (
		<>
			<div className='px-5 py-24 h-full'>
				<div className='flex flex-col items-center justify-center min-h-40'>
					<div className='mb-5 flex items-center justify-center [&>svg]:shrink-0'>
						{icon ?? (
							<img
								alt=''
								src='/images/ic_empty_cart.svg'
								width={100}
								height={100}
							/>
						)}
					</div>
					<h2 className='text-xl font-semibold text-center mb-2'>{title}</h2>
					<p
						className='text-center mt-2'
						dangerouslySetInnerHTML={{ __html: sanitizeHtml(text) }}
					/>
				</div>
			</div>
		</>
	)
}
