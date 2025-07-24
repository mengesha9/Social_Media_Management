import React from "react"

export default function PageHeader({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <h1 className="mb-5 flex items-center gap-2 text-3xl font-medium md:text-2xl">
      {children}
    </h1>
  )
}
