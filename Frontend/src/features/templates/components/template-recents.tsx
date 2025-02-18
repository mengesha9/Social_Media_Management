import TemplateCard from "@/components/interface/card/template/template-card"
import StandardHeader from "@/components/interface/header/standard-header"
import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"
import { buttonVariants } from "@/components/ui/button"
import { Template } from "@/lib/types/template"
import Link from "next/link"

export default function RecentTemplates({
  displayEnvironment,
  initialData,
}: {
  displayEnvironment: "templates" | "overview"
  initialData: Template[]
}) {
  return (
    <SectionLayout flexDirection="column">
      <div className="flex justify-between items-center">
        <StandardHeader
          title={"Recent Templates"}
          subtitle={"Browse our most recent templates"}
          direction="column"
          containerGap="sm"
        />
        <Link
          href="/dashboard/templates"
          className={buttonVariants({ variant: "outline" })}
        >
          View all templates
        </Link>
      </div>
      <GridLayout columns={2} gap="sm">
        {initialData.map((template) => (
          <TemplateCard key={template.id} template={template} />
        ))}
      </GridLayout>
    </SectionLayout>
  )
}
