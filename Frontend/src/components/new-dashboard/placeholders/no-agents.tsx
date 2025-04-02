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
      className={`flex flex-col items-center justify-center gap-6 rounded-md p-4 border border-gray-100 bg-gray-50/70 py-16 ${className}`}
      style={style}
    >
      <Image
        src="/main/illustrations/agent-illustration.svg"
        alt="No agents"
        width={100}
        height={100}
      />
      <div className="flex flex-col gap-2 max-w-lg text-center">
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  )
}
