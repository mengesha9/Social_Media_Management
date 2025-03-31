import { Template } from "@/lib/types/template"
import { cn } from "@/lib/utils"
import { InferSelectModel } from "drizzle-orm"
import { charactersTable } from "@/db/schema/character/character-schema"

interface TemplateDescriptionProps {
  template: Template | null
  theme?: "light" | "dark"
  heightLimit?: boolean
  showOnlyBasic?: boolean
}

const TemplateDescription = ({
  template,
  theme = "light",
  heightLimit = false,
  showOnlyBasic = false,
}: TemplateDescriptionProps) => {
  const { description, character } = template || {}

  // Check if character is a string or an object and handle accordingly
  const characterData =
    typeof character === "string"
      ? null
      : (character as InferSelectModel<typeof charactersTable>)

  const renderSection = (title: string, items: string[] | undefined) => {
    if (!items || !Array.isArray(items) || items.length === 0) return null

    const firstThree = items.slice(0, 3)
    const remaining = items.length - 3

    return (
      <div className="mb-4">
        <h3
          className={cn(
            theme === "dark" ? "text-white" : "text-gray-900",
            "text-sm font-semibold mb-2"
          )}
        >
          {title}
        </h3>
        <div className="flex flex-wrap gap-2">
          {firstThree.map((item, index) => (
            <div
              key={index}
              className="px-3 py-1 bg-gray-100 rounded-full text-sm text-gray-600"
            >
              {item}
            </div>
          ))}
          {remaining > 0 && (
            <div className="px-3 py-1 bg-gray-100 rounded-full text-sm text-gray-500">
              +{remaining} more
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <span
        className={cn(
          theme === "dark" ? "text-white" : "text-gray-700",
          "text-base pr-2 block mb-4",
          heightLimit && "line-clamp-3 font-light"
        )}
      >
        {description || ""}
      </span>

      {!showOnlyBasic && characterData && (
        <>
          {renderSection("Bio", characterData.bio)}
          {renderSection("Topics", characterData.topics)}
          {renderSection("Knowledge", characterData.knowledge)}
          {renderSection("Style", characterData.generalStyle)}
          {renderSection("Post Examples", characterData.postExamples)}
        </>
      )}
    </div>
  )
}

export default TemplateDescription
