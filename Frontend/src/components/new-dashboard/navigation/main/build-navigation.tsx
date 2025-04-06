import ElementBuildLinks from "../elements/element-build-links"
import ElementLogo from "../elements/element-logo"

export default function BuildNavigation() {
  return (
    <div className="flex flex-row justify-between mt-8 items-center">
      <ElementLogo className="p-0" />
      <ElementBuildLinks />
    </div>
  )
}
