import { getMediaSrcSet, getMediaUrl } from '@/utils/helpers'
import { memo, type ImgHTMLAttributes } from 'react'

const WEBP_ENABLED = import.meta.env.VITE_CDN_WEBP_ENABLED === '1'
const AVIF_ENABLED = import.meta.env.VITE_CDN_AVIF_ENABLED === '1'

interface PictureProps
	extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> {
	folder: string
	file: string
	widths?: number[]
	/** Размер по умолчанию (как `?w=`). Используется для `<img src>` fallback. */
	fallbackWidth?: number
	/** Отключить webp/avif даже если включены глобально. */
	disableModernFormats?: boolean
}

/**
 * <picture> с AVIF → WebP → оригинал. Включается только если в .env заданы
 * VITE_CDN_AVIF_ENABLED=1 / VITE_CDN_WEBP_ENABLED=1 (защита от 404 на CDN
 * который не умеет ?fmt=).
 *
 * Использование:
 *   <Picture folder="products" file={img} widths={[400, 800]} alt="..." />
 *
 * sizes по умолчанию не задаём — пробрасывается через props при необходимости.
 */
function PictureImpl({
	folder,
	file,
	widths = [400, 800],
	fallbackWidth,
	disableModernFormats,
	alt = '',
	...rest
}: PictureProps) {
	if (!file) {
		return (
			<img
				src='/images/no-photo.png'
				alt={alt}
				loading='lazy'
				decoding='async'
				{...rest}
			/>
		)
	}

	const useWebp = WEBP_ENABLED && !disableModernFormats
	const useAvif = AVIF_ENABLED && !disableModernFormats

	const fallbackSrc = getMediaUrl(folder, file, fallbackWidth)
	const fallbackSrcSet = getMediaSrcSet(folder, file, widths)

	if (!useWebp && !useAvif) {
		return (
			<img
				src={fallbackSrc}
				srcSet={fallbackSrcSet}
				alt={alt}
				loading='lazy'
				decoding='async'
				{...rest}
			/>
		)
	}

	return (
		<picture>
			{useAvif && (
				<source
					type='image/avif'
					srcSet={getMediaSrcSet(folder, file, widths, 'avif')}
				/>
			)}
			{useWebp && (
				<source
					type='image/webp'
					srcSet={getMediaSrcSet(folder, file, widths, 'webp')}
				/>
			)}
			<img
				src={fallbackSrc}
				srcSet={fallbackSrcSet}
				alt={alt}
				loading='lazy'
				decoding='async'
				{...rest}
			/>
		</picture>
	)
}

export const Picture = memo(PictureImpl)
