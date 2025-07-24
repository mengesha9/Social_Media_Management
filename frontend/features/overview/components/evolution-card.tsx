"use client"

import { CalendarIcon, CornerLeftUpIcon, SquareDashed, InfoIcon, SparklesIcon } from "lucide-react"
import { format, formatDistanceToNow } from "date-fns"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { AgentInfo } from "@/types/agent"
import { useEffect, useState } from "react"
import { getCharacterEvolutionClient, CharacterEvolution } from "@/fetches/agent/getCharacterEvolutionClient"
import { setActiveCharacter } from "@/mutations/agent/setActiveCharacter"
import { toast } from "@/utils/toast"

interface EvolutionCardProps {
  agent: AgentInfo<{ withCredentials: true }>
}

export function EvolutionCard({ agent }: EvolutionCardProps) {
  const [characters, setCharacters] = useState<CharacterEvolution[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [settingActive, setSettingActive] = useState<string | null>(null)

  useEffect(() => {
    async function fetchEvolution() {
      if (!agent.id) return
      
      setLoading(true)
      const { data, error: fetchError } = await getCharacterEvolutionClient(agent.id)
      
      if (fetchError) {
        setError(fetchError)
      } else {
        setCharacters(data || [])
      }
      
      setLoading(false)
    }

    fetchEvolution()
  }, [agent.id])

  const handleSetActive = async (characterId: string) => {
    setSettingActive(characterId)
    
    const { data, error: setError } = await setActiveCharacter(agent.id, characterId)
    
    if (setError) {
      toast({
        title: "Error",
        description: setError,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Character set as active successfully",
      })
      
      // Refresh the evolution data to update the isCurrent status
      const { data: refreshedData } = await getCharacterEvolutionClient(agent.id)
      if (refreshedData) {
        setCharacters(refreshedData)
      }
    }
    
    setSettingActive(null)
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
        {loading ? (
          <div className="h-full flex items-center justify-center p-4 sm:p-6">
            <div className="relative w-full h-full max-w-xs sm:max-w-sm mx-auto">
              <div className="relative h-full flex flex-col items-center justify-center text-center px-4 sm:px-6">
                <div className="rounded-full bg-primary/10 p-3 sm:p-4 mb-3 sm:mb-4 animate-pulse">
                  <SparklesIcon className="h-6 sm:h-8 w-6 sm:w-8 text-primary" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-foreground mb-1.5 sm:mb-2">
                  Loading evolution history...
                </p>
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-4 sm:p-6">
            <div className="relative w-full h-full max-w-xs sm:max-w-sm mx-auto">
              <div className="relative h-full flex flex-col items-center justify-center text-center px-4 sm:px-6">
                <div className="rounded-full bg-destructive/10 p-3 sm:p-4 mb-3 sm:mb-4">
                  <InfoIcon className="h-6 sm:h-8 w-6 sm:w-8 text-destructive" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-foreground mb-1.5 sm:mb-2">
                  Failed to load evolution history
                </p>
                <p className="text-xs text-muted-foreground">
                  {error}
                </p>
              </div>
            </div>
          </div>
        ) : characters.length === 0 ? (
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
            {characters.map((character) => (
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

                {character.previousName && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
                    <CornerLeftUpIcon className="h-3 w-3" />
                    <span>{character.previousName}</span>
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
                    loading={settingActive === character.id}
                    onClick={() => handleSetActive(character.id)}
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