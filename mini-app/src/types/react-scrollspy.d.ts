declare module 'react-scrollspy' {
	const Scrollspy: React.FC<{
		items: string[]
		currentClassName?: string
		offset?: number
		onUpdate?: (element: HTMLElement | null) => void
		className?: string
		children?: React.ReactNode
	}>
	export default Scrollspy
}
