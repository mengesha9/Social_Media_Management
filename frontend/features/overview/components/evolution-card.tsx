import { CalendarIcon, CornerLeftUpIcon, SquareDashed, InfoIcon, SparklesIcon, GitBranchIcon } from "lucide-react"
import { format, formatDistanceToNow } from "date-fns"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { AgentInfo } from "@/types/agent"
import { InferSelectModel, charactersTable } from "@squib/db"
import { useState, useEffect } from "react"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

type Character = InferSelectModel<typeof charactersTable>

interface EvolutionCardProps {
  agent: AgentInfo<{ withCredentials: true }>
}

export function EvolutionCard({ agent }: EvolutionCardProps) {
  const [characters, setCharacters] = useState<Character[]>([])
  const [isLoading, setIsLoading] = useState(true)
  
  // Fetch characters for this agent
  useEffect(() => {
    const fetchCharacters = async () => {
      try {
        const response = await fetchWithAuthClient(
          `${process.env.NEXT_PUBLIC_EXPRESS_API_URL}/analytics/characters/${agent.id}`
        )
        if (response.ok) {
          const data = await response.json()
          setCharacters(data.characters || [])
        }
      } catch (error) {
        console.error("Failed to fetch characters:", error)
      } finally {
        setIsLoading(false)
      }
    }
    
    if (agent.id) {
      fetchCharacters()
    }
  }, [agent.id])
  
  // Find the current active character
  const currentCharacter = characters.find(char => char.agentId === agent.id && !characters.some(c => c.previousId === char.id))
  const evolutionChain = characters.slice(0, 3) // Show last 3 evolutions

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
        {characters.length === 0 || !currentCharacter ? (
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
          <div className="flex flex-col h-full">
            {/* Current Character Info */}
            <div className="border-b pb-3 mb-3">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-primary animate-pulse" />
                  <span className="text-sm font-medium">{currentCharacter.name}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  Active
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Created {format(new Date(currentCharacter.createdAt), "MMM d, yyyy")}
              </p>
            </div>
            
            {/* Evolution Timeline */}
            <div className="flex-1 overflow-y-auto space-y-2">
              <div className="text-xs font-medium text-muted-foreground mb-1">Evolution History</div>
              
              {evolutionChain.length > 1 ? (
                <div className="space-y-2">
                  {evolutionChain.map((character, index) => {
                    const isFirst = index === 0
                    const isLast = index === evolutionChain.length - 1
                    
                    return (
                      <div key={character.id} className="relative">
                        {/* Connection line */}
                        {!isLast && (
                          <div className="absolute left-[7px] top-[18px] w-[2px] h-[calc(100%+8px)] bg-border" />
                        )}
                        
                        <div className="flex items-start gap-3">
                          {/* Node */}
                          <div className={`relative z-10 flex-shrink-0 size-4 rounded-full border-2 ${
                            character.id === currentCharacter.id
                              ? "bg-primary border-primary"
                              : "bg-background border-muted-foreground"
                          }`}>
                            {character.id === currentCharacter.id && (
                              <div className="absolute inset-0 rounded-full bg-primary animate-ping opacity-20" />
                            )}
                          </div>
                          
                          {/* Content */}
                          <div className="flex-1 -mt-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium">
                                {character.name}
                              </span>
                              {character.id === currentCharacter.id && (
                                <span className="text-xs text-primary">(Current)</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(character.createdAt), { addSuffix: true })}
                            </p>
                            {character.feedbackApplied && character.feedbackApplied.length > 0 && (
                              <div className="mt-1 text-xs text-muted-foreground">
                                <span className="italic">
                                  {character.feedbackApplied.length} improvement{character.feedbackApplied.length > 1 ? 's' : ''} applied
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  
                  {characters.length > 3 && (
                    <div className="pl-7 text-xs text-muted-foreground italic">
                      +{characters.length - 3} more evolution{characters.length - 3 > 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-muted-foreground italic">
                  No previous evolutions yet. Your agent will evolve as it learns from interactions.
                </div>
              )}
            </div>
            
            {/* Stats Summary */}
            {characters.length > 0 && (
              <div className="border-t pt-2 mt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Total Evolutions</span>
                  <span className="font-medium">{characters.length}</span>
                </div>
                {currentCharacter.feedbackApplied && currentCharacter.feedbackApplied.length > 0 && (
                  <div className="flex items-center justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Current Improvements</span>
                    <span className="font-medium">{currentCharacter.feedbackApplied.length}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}