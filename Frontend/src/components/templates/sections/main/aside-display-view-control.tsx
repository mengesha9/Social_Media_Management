"use client"

import { useState } from "react"

export const AsideDisplayViewControl = ({
  children,
}: {
  children: React.ReactNode
}) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative top-16">
      <div className="flex-shrink-0 w-[300px] sticky top-4">{children}</div>
      {/* <div className="flex-grow"></div> */}
    </div>
  )
}
