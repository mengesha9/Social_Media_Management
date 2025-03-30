export default function PageHeader({
  title,
  children,
}: {
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-row justify-between items-center mt-2">
      <h1 className="text-2xl font-medium">{title}</h1>
      {children}
    </div>
  )
}
