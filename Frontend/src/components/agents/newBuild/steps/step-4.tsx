import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import SwitchInput from "../../build/forms/items/switch-input"
import SliderInput from "../../build/forms/items/slider-input"
import DropdownInput from "../../build/forms/items/dropdown-input"
import { useAgentBuildForm } from "@/context/agent-build-provider"
import { Model } from "@/hooks/use-agent"

const models: { key: Model; value: string }[] = [
  { key: Model.CLAUDE_3_OPUS, value: Model.CLAUDE_3_OPUS },
  { key: Model.CLAUDE_3_SONNET, value: Model.CLAUDE_3_SONNET },
]

export default function Step4() {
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
          title="Advanced settings"
          subtitle="Set preference for performance"
          size="xs"
        />
        <Card>
          <DropdownInput
            control={form.control}
            name="model"
            label="Model"
            labelDescription="Select the model to use for the agent"
            placeholder="Select model"
            displayType="row"
            options={models}
          />
        </Card>
        <Card>
          <SliderInput
            label="Posting rate range"
            labelDescription="The amount of post agent can create per hour"
            control={form.control}
            name="postRange"
            displayType="row"
          />
        </Card>
        <Card>
          <SwitchInput
            control={form.control}
            name="suggestedReplies"
            label="Suggested replies"
            labelDescription="Enable suggested replies"
          />
        </Card>
      </Card>
    </SectionLayout>
  )
}
