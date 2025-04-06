export default function BuildHeader({ mode }: { mode: "build" | "edit" }) {
  return (
    <div className="flex flex-col gap-2 mt-6">
      <h1 className="text-xl font-medium">
        {mode === "build" ? "Build Your Agent" : "Modify Your Agent"}
      </h1>
      <p className="text-md text-gray-700">
        {mode === "build"
          ? "Follow the instruction to build your very own, fully autonomous agent"
          : "Modify your agent to change its behavior"}
      </p>
    </div>
  )
}
