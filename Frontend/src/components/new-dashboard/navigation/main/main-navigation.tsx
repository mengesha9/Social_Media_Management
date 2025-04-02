import { createClient } from "@/lib/utils/supabase/server"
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

export default async function MainNavigation() {
  const client = await createClient()
  const {
    data: { user },
  } = await client.auth.getUser()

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
