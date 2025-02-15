import Card from "@/components/interface/card/card"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import Step1AuthForm from "./step-1-auth-form"
import Step1DataForm from "./step-1-data-form"
export default function Step1() {
  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title="Autofill from X (formerly Twitter)"
          subtitle="Enter your twitter account details to autofill key fields"
          size="xs"
        />
        <Step1AuthForm />
        <Step1DataForm />
      </Card>
    </SectionLayout>
  )
}
