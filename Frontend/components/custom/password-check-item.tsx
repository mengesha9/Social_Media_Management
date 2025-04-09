import { CheckIcon } from "lucide-react"

import { XIcon } from "lucide-react"

interface PasswordCheckItemProps {
  label: string
  condition: boolean
}

export const PasswordCheckItem = ({
  label,
  condition,
}: PasswordCheckItemProps) => {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`flex items-center justify-center rounded-full p-1 transition-colors duration-200 ${
          condition ? "bg-green-200" : "bg-muted"
        }`}
      >
        {condition ? (
          <CheckIcon className={`size-3 stroke-[3px] text-green-700`} />
        ) : (
          <XIcon className={`size-3 stroke-[3px] text-gray-400`} />
        )}
      </div>
      <p className="text-muted-foreground text-sm">{label}</p>
    </div>
  )
}
