import ElementBuildLinks from "@/features/build-v2/navigation/elements/element-build-links"
import ElementLogo from "@/features/build-v2/navigation/elements/element-logo"

export default function BuildNavigation() {
  return (
    <div className="mt-8 flex flex-row items-center justify-between px-16">
      <ElementLogo className="p-0" />
      <ElementBuildLinks />
    </div>
  )
}
