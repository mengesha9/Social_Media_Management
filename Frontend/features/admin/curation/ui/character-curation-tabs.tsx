import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BrainIcon, PaletteIcon, UserCogIcon, UserIcon } from "lucide-react"
import { CurationAssign } from "../curation-actions/curation-assign"
import BehaviorTab from "./behavior-tab"
import ProfileTab from "./profile-tab"
import StyleTab from "./style-tab"

export default function CharacterCurationTabs() {
  return (
    <Tabs defaultValue="profile" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="profile" className="flex items-center gap-2">
          <UserIcon className="h-4 w-4" />
          Profile
        </TabsTrigger>
        <TabsTrigger value="behavior" className="flex items-center gap-2">
          <BrainIcon className="h-4 w-4" />
          Behavior
        </TabsTrigger>
        <TabsTrigger value="style" className="flex items-center gap-2">
          <PaletteIcon className="h-4 w-4" />
          Style
        </TabsTrigger>
        <TabsTrigger value="content" className="flex items-center gap-2">
          <UserCogIcon className="h-4 w-4" />
          Admin Assignment
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile" className="mt-6">
        <ProfileTab />
      </TabsContent>  

      <TabsContent value="behavior" className="mt-6">
        <BehaviorTab />
      </TabsContent>

      <TabsContent value="style" className="mt-6">
        <StyleTab />
      </TabsContent>

      <TabsContent value="content" className="mt-6">
        <CurationAssign />
      </TabsContent>
    </Tabs>
  )
}
