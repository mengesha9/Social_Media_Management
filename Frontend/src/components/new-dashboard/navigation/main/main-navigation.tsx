import {
  mainLinks,
  profileLinks,
} from "@/new-src/constants/navigation/main-links"
import { getUserData } from "@/new-src/utils/supabase/getUserData"
import ElementLinks from "../elements/element-links"
import ElementLogo from "../elements/element-logo"
import ElementProfile from "../elements/element-profile"
import ElementWrapper, {
  ElementWrapperBottom,
  ElementWrapperMain,
} from "../elements/element-wrapper"

export default async function MainNavigation() {
  const { data: user } = await getUserData({
    withAgentRuntimeSessions: false,
    withOngoingAgentRuntimeSessions: false,
    withSubscriptions: false,
    withAgents: false,
  })

  return (
    <ElementWrapper>
      <ElementWrapperMain>
        <ElementLogo />
        {/* <ElementSearch /> */}
        <ElementLinks links={mainLinks} />
      </ElementWrapperMain>
      {user && (
        <ElementWrapperBottom>
          <ElementProfile links={profileLinks} user={user} />
        </ElementWrapperBottom>
      )}
    </ElementWrapper>
  )
}
