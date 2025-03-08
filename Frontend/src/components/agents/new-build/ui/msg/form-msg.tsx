import { CheckIcon } from "@heroicons/react/24/outline"

export default function FormMsg({
  header,
  subheading,
}: {
  header: string
  subheading: string
}) {
  return (
    <div className="flex flex-row gap-2 border border-green-800/10 rounded-lg p-4 bg-green-500/20">
      <div className="h-5">
        <CheckIcon className="w-5 h-5 text-green-800" />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium text-green-800">{header}</h3>
        <p className="text-xs text-green-800/80">{subheading}</p>
      </div>
    </div>
  )
}
