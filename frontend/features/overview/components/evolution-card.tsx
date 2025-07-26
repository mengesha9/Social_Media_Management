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

  // Get the 4 most recent characters, sorted by creation date (newest first)
  const recentCharacters = evolutionData
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4)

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
        {recentCharacters.length === 0 ? (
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
          <div className="space-y-1 h-full overflow-hidden">
            {recentCharacters.map((character, index) => (
              <div
                key={character.id}
                className={`p-1.5 rounded border transition-colors ${
                  character.isCurrent 
                    ? "bg-primary/5 border-primary/20" 
                    : "bg-muted/20 border-border/50"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    {/* Header */}
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className={`size-2 rounded-full ${
                          character.isCurrent 
                            ? "bg-primary" 
                            : "bg-muted-foreground/30"
                        }`}
                      />
                      <h4 className="font-medium text-sm truncate">{character.name}</h4>
                      {character.isCurrent && (
                        <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium ml-auto">
                          Active
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="space-y-1 ml-4">
                      {character.previousId && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CornerLeftUpIcon className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">
                            From {evolutionData.find(c => c.id === character.previousId)?.name || 'previous'}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarIcon className="h-3 w-3 flex-shrink-0" />
                        <span>{format(character.createdAt, "MMM d")}</span>
                      </div>

                      {character.feedbackApplied && character.feedbackApplied.length > 0 && (
                        <div className="flex items-center gap-1 text-xs ml-auto">
                          <span className="text-muted-foreground/70">Improvements</span>
                          <span className="font-medium text-foreground bg-muted/50 px-1.5 py-0.5 rounded text-xs">
                            {character.feedbackApplied.length}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Button */}
                  {!character.isCurrent && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="ml-2 h-6 px-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 flex-shrink-0"
                      onClick={() => handleSetActive(character.id)}
                      loading={loadingCharacterId === character.id}
                      disabled={isPending}
                    >
                      Activate
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}