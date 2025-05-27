import { cn } from "@/utils/ui/utils"
import { ChevronDown } from "lucide-react"
import { useState } from "react"

export function FormDisplayDropdown({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex flex-col gap-6 rounded-md border border-gray-200 p-4">
      <button
        className="cursor-pointer flex w-full items-center justify-between text-left"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <div className="flex flex-col gap-1">
          <h3 className="text-md font-medium">{title}</h3>
          <p className="text-sm text-gray-500">{description}</p>
        </div>
        <div className="flex items-center justify-between">
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")}
          />
        </div>
      </button>
      {isOpen && children}
    </div>
  )
}
