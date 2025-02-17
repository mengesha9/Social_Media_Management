export default async function DocSubPage({
  params,
}: {
  params: Promise<{ page: string; subpage: string }>
}) {
  const slug = await params
  const subpage = slug.subpage

  return <div className="animate-appear">Subpage: {subpage}</div>
}
