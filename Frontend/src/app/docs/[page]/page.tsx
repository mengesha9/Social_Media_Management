export default async function DocPage({
  params,
}: {
  params: Promise<{ page: string }>
}) {
  const slug = await params
  const page = slug.page

  return <div className="animate-appear">Page: {page}</div>
}
