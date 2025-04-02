export default function ElementWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      style={{ height: "calc(100vh - 16px)" }}
      className="flex flex-col p-2 rounded-md bg-white border border-gray-200 sticky top-2"
    >
      {children}
    </div>
  )
}

export function ElementWrapperMain({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="flex flex-col gap-4 flex-1">{children}</div>
}

export function ElementWrapperBottom({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="flex flex-col gap-4">{children}</div>
}
