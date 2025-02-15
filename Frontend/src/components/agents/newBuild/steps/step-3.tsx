import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import ArrayInput from "@/components/agents/build/forms/items/array-input"
import CheckboxInput from "@/components/agents/build/forms/items/checkbox-input"
import SwitchInput from "@/components/agents/build/forms/items/switch-input"
import Card from "@/components/interface/card/card"
import { useAgentBuildForm } from "@/context/agent-build-provider"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export default function Step3() {
  const { form, mode } = useAgentBuildForm()
  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title="Define voice"
          subtitle="Tell us how you want your agent to interact with users"
          size="xs"
        />
        <Card>
          <ArrayInput
            label="Adjectives"
            labelDescription="Characteristics that define your agent"
            control={form.control}
            name="adjectives"
            displayType="row"
            required
          />
          <ArrayInput
            label="Knowledge"
            labelDescription="What your agent knows about"
            control={form.control}
            name="knowledge"
            displayType="row"
            required
          />
          <ArrayInput
            label="Topics"
            labelDescription="Key topics your agent would engage with"
            control={form.control}
            name="topics"
            displayType="row"
            required
          />
          <ArrayInput
            label="Style"
            labelDescription="How your agent talks"
            control={form.control}
            name="style"
            displayType="row"
            required
          />
        </Card>
        <Card>
          <SwitchInput
            label="Template this agent"
            labelDescription="Save this build as a template"
            control={form.control}
            name="template"
          />
        </Card>
        {mode === "build" && (
          <CheckboxInput
            label={
              <div>
                By completing this process, you accept our{" "}
                <Link
                  href="/dashboard/ai-agents"
                  className={cn(
                    buttonVariants({ variant: "link" }),
                    "text-sm p-0"
                  )}
                >
                  terms and conditions
                </Link>
              </div>
            }
            control={form.control}
            name="terms"
          />
        )}
      </Card>
    </SectionLayout>
  )
}
