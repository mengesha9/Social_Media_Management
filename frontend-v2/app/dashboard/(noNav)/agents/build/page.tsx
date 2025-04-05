import React from "react"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ id: string }>
}) {
  const { id } = await searchParams
  return <div>Build page, no nav, {id}</div>
}
