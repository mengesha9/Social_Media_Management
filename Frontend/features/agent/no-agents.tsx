import Image from "next/image"

export default function NoAgents({
  message,
  className,
  style,
}: {
  message: string
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-6 rounded-md border border-gray-100 bg-gray-50/70 p-4 py-16 ${className}`}
      style={style}
    >
      <Image
        src="/main/illustrations/agent-illustration.svg"
        alt="No agents"
        width={100}
        height={100}
      />
      <div className="flex max-w-lg flex-col gap-2 text-center">
        <p className="text-muted-foreground text-sm">{message}</p>
      </div>
    </div>
  )
}
