import BuildAgentDropdown from "./build-agent-dropdown"

export default function RightSideMenu() {
  return null
  return (
    <div className="sticky top-2 flex h-[calc(100vh_-_16px)] w-46 flex-shrink-0 flex-col gap-3 max-md:hidden lg:w-56 xl:w-75">
      <BuildAgentDropdown />
    </div>
  )
}
