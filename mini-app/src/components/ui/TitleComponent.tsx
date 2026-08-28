export default function TitleComponent({ title }: { title: string }) {
	// const navigate = useNavigate()

	// const handleBackClick = () => {
	// 	navigate(-1)
	// }
	return (
		<h1 className='flex items-center font-bold text-2xl text-pretty tracking-tight'>
			{title}
		</h1>
	)
}
