import StandardInput from "@/components/agents/build/forms/items/standard-input"
import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { useAgentBuildForm } from "@/context/agent-build-provider"
import ArrayInput from "../../build/forms/items/array-input"

export default function Step2() {
  const { form } = useAgentBuildForm()
  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title="Agent profile"
          subtitle="Build profile to personalize your agent"
          size="xs"
        />
        <Card>
          <div className="flex flex-col gap-6">
            <StandardInput
              label="Name"
              control={form.control}
              name="name"
              type="text"
              displayType="row"
              required
            />
            <ArrayInput
              label="Bio"
              control={form.control}
              name="bio"
              displayType="row"
              required
            />
            <StandardInput
              label="System"
              labelDescription="What does your agent do?"
              control={form.control}
              name="system"
              type="textarea"
              displayType="row"
              required
            />
            <ArrayInput
              label="Lore"
              control={form.control}
              name="lore"
              displayType="row"
              required
            />
            <ArrayInput
              label="Post Examples"
              control={form.control}
              name="postExamples"
              displayType="row"
              required
            />
          </div>
        </Card>
      </Card>
    </SectionLayout>
  )
}
