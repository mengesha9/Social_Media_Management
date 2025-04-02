import React from "react"

export default function PageHeader({
  children,
}: {
  children: React.ReactNode
}) {
  return <h1 className="my-5 text-2xl font-medium">{children}</h1>
}
