import Separator from "@/components/interface/separator/separator"
import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"
import TemplateTagDescriptionItem from "@/components/templates/sections/display/template-tag-item"
import { buttonVariants } from "@/components/ui/button"
import { Template } from "@/lib/types/template"
import {
  BookOpenIcon,
  BuildingOfficeIcon,
  ChatBubbleLeftEllipsisIcon,
  PaintBrushIcon,
  PencilIcon,
  UserIcon,
} from "@heroicons/react/24/outline"
import { BrainIcon } from "lucide-react"
import { charactersTable } from "@/db/schema/character/character-schema"
import { InferSelectModel } from "drizzle-orm"

import Link from "next/link"

interface TemplateDisplayProps {
  template: Template
}

export default function TemplateDisplay({ template }: TemplateDisplayProps) {
  return (
    <GridSection columns={3} gap="lg" paddingBottom="lg">
      <TemplateHeader template={template} />
      {/* <DisplayHeading template={template} /> */}
      <Separator />
      <TemplateDescription template={template} />
      {/* <DisplayContent template={template} /> */}
    </GridSection>
  )
}

const TemplateHeader = ({ template }: { template: Template }) => {
  return (
    <SectionLayout flexDirection="column" className="gap-4">
      <SectionLayout
        flexDirection="row"
        horizontalPadding="none"
        className="justify-between"
      >
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">{template.name}</h1>
          {template.category === "People" && (
            <span className="flex items-center gap-2">
              <UserIcon className="w-4 h-4" />
              Person
            </span>
          )}
          {template.category === "Industry" && (
            <span className="flex items-center gap-2">
              <BuildingOfficeIcon className="w-4 h-4" />
              Industry
            </span>
          )}
        </div>
        <div className="flex flex-row gap-2">
          <Link
            href={`/dashboard/ai-agents/newBuild?templateId=${template.id}`}
            className={buttonVariants({ variant: "outline" })}
          >
            Clone character
          </Link>
        </div>
      </SectionLayout>
    </SectionLayout>
  )
}

const TemplateDescription = ({ template }: { template: Template }) => {
  // Check if character is a string or an object and handle accordingly
  const character =
    typeof template.character === "string"
      ? null
      : (template.character as InferSelectModel<typeof charactersTable>)

  // If character is a string (ID), we can't display character details
  if (!character) {
    return (
      <SectionLayout flexDirection="column" className="gap-12">
        <p>Character details not available</p>
      </SectionLayout>
    )
  }

  return (
    <SectionLayout flexDirection="column" className="gap-12">
      <TemplateTagDescriptionItem
        header="Topics"
        icon={<UserIcon className="size-5" />}
        tags={character.topics}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="Adjectives"
        icon={<UserIcon className="size-5" />}
        tags={character.adjectives}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="Biography"
        icon={<BookOpenIcon className="size-5" />}
        tags={character.bio}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="Knowledge"
        icon={<BrainIcon className="size-5 stroke-1" />}
        tags={character.knowledge}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="Lore"
        icon={<PencilIcon className="size-5" />}
        tags={character.lore}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="General Style"
        icon={<PaintBrushIcon className="size-5" />}
        tags={character.generalStyle}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
      <TemplateTagDescriptionItem
        header="Post Examples"
        icon={<ChatBubbleLeftEllipsisIcon className="size-5" />}
        tags={character.postExamples}
        tooltip="Lets put this in some objects.ts file and use this explainer in the form as well."
      />
    </SectionLayout>
  )
}
