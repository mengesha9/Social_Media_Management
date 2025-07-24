import { CalendarIcon, CornerLeftUpIcon, SquareDashed, InfoIcon, SparklesIcon } from "lucide-react"
import { format, formatDistanceToNow } from "date-fns"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { AgentInfo } from "@/types/agent"
import { CharacterEvolution } from "@/fetches/agent/getCharacterEvolution"
import { setActiveCharacter } from "@/mutations/agent/setActiveCharacter"
import { toast } from "@/utils/toast"
import { useState, useTransition } from "react"

interface EvolutionCardProps {
  agent: AgentInfo<{ withCredentials: true }>
  evolutionData?: CharacterEvolution[]
}

export function EvolutionCard({ agent, evolutionData = [] }: EvolutionCardProps) {
  const [isPending, startTransition] = useTransition()
  const [loadingCharacterId, setLoadingCharacterId] = useState<string | null>(null)

  const handleSetActive = async (characterId: string) => {
    setLoadingCharacterId(characterId)
    
    startTransition(async () => {
      try {
        const result = await setActiveCharacter(agent.id, characterId)
        
        if (result.success) {
          toast({
            title: "Character Updated",
            description: "Successfully set as active character",
            variant: "default",
          })
        } else {
          toast({
            title: "Error",
            description: result.error || "Failed to set active character",
            variant: "destructive",
          })
        }
      } catch (error) {
        toast({
          title: "Error",
          description: "An unexpected error occurred",
          variant: "destructive",
        })
      } finally {
        setLoadingCharacterId(null)
      }
    })
  }

  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <h3 className="font-semibold text-sm sm:text-base">Evolution</h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Track your agent's evolution over time.<br />
            Run your agent for 3-7 days to see optimal finetuning results.
          </TooltipContent>
        </Tooltip>
      </div>
      
      <div className="flex-1 overflow-hidden">
        {evolutionData.length === 0 ? (
          <div className="h-full flex items-center justify-center p-4 sm:p-6">
            <div className="relative w-full h-full max-w-xs sm:max-w-sm mx-auto">
              {/* Dotted border container */}
              <div className="absolute inset-0 border-2 border-dashed border-primary/30 rounded-lg" />
              
              {/* Content */}
              <div className="relative h-full flex flex-col items-center justify-center text-center px-4 sm:px-6">
                <div className="rounded-full bg-primary/10 p-3 sm:p-4 mb-3 sm:mb-4">
                  <SparklesIcon className="h-6 sm:h-8 w-6 sm:w-8 text-primary" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-foreground mb-1.5 sm:mb-2">
                  Your persona's evolution will display here when you start using and training your agent
                </p>
                <p className="text-xs text-muted-foreground">
                  It evolves and grows with you
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 overflow-y-auto max-h-full pr-2">
            {evolutionData.map((character) => (
              <div
                key={character.id}
                className={`p-4 rounded-lg border ${
                  character.isCurrent 
                    ? "bg-primary/5 border-primary/20" 
                    : "bg-muted/30"
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`size-3 rounded-full border ${
                        character.isCurrent 
                          ? "border-primary bg-primary" 
                          : "bg-muted"
                      }`}
                    />
                    <h4 className="font-medium text-sm">{character.name}</h4>
                  </div>
                  {character.isCurrent && (
                    <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                      Active
                    </span>
                  )}
                </div>

                {character.previousId && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
                    <CornerLeftUpIcon className="h-3 w-3" />
                    <span>Evolved from previous version</span>
                  </div>
                )}

                <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
                  <CalendarIcon className="h-3 w-3" />
                  <span>{format(character.createdAt, "MMM d, yyyy")}</span>
                </div>

                {character.feedbackApplied && character.feedbackApplied.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-medium">Improvements:</p>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      {character.feedbackApplied.slice(0, 2).map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span>•</span>
                          <span className="line-clamp-1">{item}</span>
                        </li>
                      ))}
                      {character.feedbackApplied.length > 2 && (
                        <li className="text-xs italic ml-4">
                          +{character.feedbackApplied.length - 2} more...
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {!character.isCurrent && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full mt-3"
                    onClick={() => handleSetActive(character.id)}
                    loading={loadingCharacterId === character.id}
                    disabled={isPending}
                  >
                    Set as Active
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}