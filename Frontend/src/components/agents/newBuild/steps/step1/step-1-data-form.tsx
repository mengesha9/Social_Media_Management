import StandardInput from "@/components/agents/newBuild/components/standard-input"
import Card from "@/components/interface/card/card"
import { useAgentBuildForm } from "@/context/agent-build-provider"

export default function Step1DataForm() {
  const { form } = useAgentBuildForm()

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <StandardInput
          label="LinkedIn"
          control={form.control}
          labelDescription="Enter your LinkedIn URL to autofill key fields"
          name="linkedInURL"
          type="text"
          displayType="row"
          placeholder="Enter your LinkedIn URL"
        />
        <StandardInput
          label="Website"
          control={form.control}
          name="websiteURL"
          type="text"
          displayType="row"
          placeholder="Enter your personal website URL"
          labelDescription="Enter your personal website URL to autofill key fields"
        />
      </div>
    </Card>
  )
}
