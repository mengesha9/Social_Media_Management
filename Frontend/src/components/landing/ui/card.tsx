import React from "react"

const Card = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="bg-white border border-gray-100 rounded-lg p-6 pb-8 shadow-[0_1px_10px_rgba(0,0,0,0.1),_inset_0_-2px_3px_rgba(0,0,0,0.2),_inset_0_2px_1px_rgba(255,255,255,0.2)]">
      {children}
    </div>
  )
}

export default Card
