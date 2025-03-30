import {
  mainLinks,
  profileLinks,
} from "@/new-src/constants/navigation/main-links"
import ElementLinks from "../elements/element-links"
import ElementLogo from "../elements/element-logo"
import ElementProfile from "../elements/element-profile"
import ElementWrapper, {
  ElementWrapperBottom,
  ElementWrapperMain,
} from "../elements/element-wrapper"

export default function MainNavigation() {
  return (
    <div>
      <ElementWrapper>
        <ElementWrapperMain>
          <ElementLogo />
          {/* <ElementSearch /> */}
          <ElementLinks links={mainLinks} />
        </ElementWrapperMain>
        <ElementWrapperBottom>
          <ElementProfile links={profileLinks} />
        </ElementWrapperBottom>
      </ElementWrapper>
    </div>
  )
}
