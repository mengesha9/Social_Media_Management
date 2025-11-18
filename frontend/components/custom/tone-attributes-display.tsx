import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { InfoIcon } from "lucide-react"

type ToneMetadata = {
  label: string
  description: string
  attributes: {
    formality: number
    emotion: number
    directness: number
    complexity: number
  }
  vocabularyHints: string[]
  syntaxPreference: string
  emojiPreference: "none" | "minimal" | "moderate"
}

export function ToneAttributesDisplay({ tone }: { tone: ToneMetadata }) {
  const attributes = [
    { name: "Formality", value: tone.attributes.formality, color: "bg-blue-500" },
    { name: "Emotion", value: tone.attributes.emotion, color: "bg-purple-500" },
    { name: "Directness", value: tone.attributes.directness, color: "bg-green-500" },
    { name: "Complexity", value: tone.attributes.complexity, color: "bg-orange-500" },
  ]

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="capitalize">
          {tone.label}
        </Badge>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <InfoIcon className="h-3 w-3 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p className="text-xs">{tone.description}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="space-y-2">
        {attributes.map((attr) => (
          <div key={attr.name} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{attr.name}</span>
              <span className="text-xs font-semibold">{attr.value}/100</span>
            </div>
            <Progress value={attr.value} className="h-1.5" indicatorClassName={attr.color} />
          </div>
        ))}
      </div>

      {tone.vocabularyHints && tone.vocabularyHints.length > 0 && (
        <div className="pt-2 border-t">
          <p className="text-xs text-muted-foreground mb-1">Vocabulary Style</p>
          <p className="text-xs">{tone.vocabularyHints.join(", ")}</p>
        </div>
      )}
    </div>
  )
}

function CompactToneDisplayComponent({ tone }: { tone?: ToneMetadata }) {
  if (!tone) return null
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className="capitalize cursor-help">
            {tone.label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-sm">
          <div className="space-y-2">
            <p className="text-xs font-semibold">{tone.description}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>Formality: {tone.attributes.formality}</div>
              <div>Emotion: {tone.attributes.emotion}</div>
              <div>Directness: {tone.attributes.directness}</div>
              <div>Complexity: {tone.attributes.complexity}</div>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export { CompactToneDisplayComponent as CompactToneDisplay }
export type { ToneMetadata }
