import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Character, useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { setCharacterAsActive } from "@/mutations/agent/setCharacterAsActive"
import { toast } from "@/utils/toast"
import { Handle, Position, useReactFlow } from "@xyflow/react"
import { format, formatDistanceToNow } from "date-fns"
import { CalendarIcon, CornerLeftUpIcon, SquareDashed, Brain } from "lucide-react"
import { useState } from "react"
import { useBrigsData } from "@/hooks/use-brigs-data"
import BrigsRadarChart from "@/features/NEW_analytics/body/brigs/brigsRadarChart"

interface CharacterCardProps {
  character: Character
  previousName: string | undefined
  isCurrent: boolean
  isLoading: boolean
  viewPreviousVersion: () => void
  handleSetAsActive: () => void
}

const CharacterCard = ({
  character,
  previousName,
  isCurrent,
  isLoading,
  viewPreviousVersion,
  handleSetAsActive,
}: CharacterCardProps) => {
  const brigsResult = useBrigsData(character.id)

  return (
    <div
      className={`bg-popover pointer-events-auto flex w-72 flex-col rounded-md border p-4 shadow-md transition-opacity duration-100 ${
        isLoading ? "opacity-50" : "opacity-100"
      }`}
    >
      <span className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center justify-center rounded-full p-1">
              <div
                className={`size-3 rounded-full border ${
                  isCurrent ? "border-primary-border bg-primary-background" : "bg-muted"
                }`}
              />
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            {isCurrent
              ? "You are using this Persona for your agent"
              : "You are not using this Persona for your agent"}
          </TooltipContent>
        </Tooltip>
        <h3 className="line-clamp-2 font-medium">{character.name}</h3>
      </span>
      {previousName ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className="text-muted-foreground hover:bg-accent -ml-1 flex w-fit cursor-pointer items-center gap-1 rounded-md p-1 text-sm"
              onClick={viewPreviousVersion}
            >
              <CornerLeftUpIcon className="h-4 w-4" />
              {previousName}
            </span>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <span className="text-muted-foreground">
              This persona's previous version was{" "}
              <span className="text-foreground font-medium">{previousName}</span>
            </span>
          </TooltipContent>
        </Tooltip>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="text-muted-foreground flex w-fit items-center gap-1 text-sm">
              <SquareDashed className="h-4 w-4" />
              No previous version
            </span>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            This is the base version of your persona with no training
          </TooltipContent>
        </Tooltip>
      )}

      <span className="text-muted-foreground flex items-center gap-1">
        <CalendarIcon className="h-4 w-4" />
        <span className="group/time relative w-max text-sm">
          <span className="absolute top-0 left-0 opacity-100 transition-opacity duration-150 group-hover/time:opacity-0">
            {format(character.createdAt, "MMM d, yyyy")}
          </span>
          <span className="text-muted-foreground pointer-events-none pr-8 opacity-0 transition-opacity duration-150 select-none group-hover/time:opacity-100">
            {formatDistanceToNow(character.createdAt, {
              addSuffix: true,
            }).replace("about ", "")}
          </span>
        </span>
      </span>
      {Array.isArray(character.feedbackApplied) && character.feedbackApplied.length > 0 && (
        <>
          {character.feedbackApplied.length === 1 ? (
            <Tooltip delayDuration={400}>
              <TooltipTrigger asChild>
                <div className="text-muted-foreground hover:bg-accent bg-background-elevated mt-2 cursor-pointer rounded-md border p-2 text-sm">
                  {character.feedbackApplied[0].length > 60
                    ? character.feedbackApplied[0].slice(0, 60) + "..."
                    : character.feedbackApplied[0]}
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline" className="max-w-xs">
                {character.feedbackApplied[0]}
              </TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip delayDuration={400}>
              <TooltipTrigger asChild>
                <ul className="text-muted-foreground hover:bg-accent bg-background-elevated mt-2 cursor-pointer list-outside list-disc rounded-md border p-2 pl-8 text-sm">
                  {character.feedbackApplied.slice(0, 2).map((item, idx) => (
                    <li key={idx}>{item.length > 60 ? item.slice(0, 60) + "..." : item}</li>
                  ))}
                  {character.feedbackApplied.length > 2 && (
                    <li className="text-muted-foreground text-xs italic">
                      +{character.feedbackApplied.length - 2} more...
                    </li>
                  )}
                </ul>
              </TooltipTrigger>
              <TooltipContent variant="outline" className="max-w-xs">
                <ul className="text-muted-foreground list-outside list-disc pl-4 text-sm">
                  {character.feedbackApplied.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          )}
        </>
      )}

      {/* BRIGS Radar Chart Section */}
      <div className="mt-4 border-t pt-4">
        <div className="flex items-center gap-2 mb-3">
          <Brain className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Personality Analysis</span>
        </div>
        
        {
          brigsResult.loading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="border-primary h-6 w-6 animate-spin rounded-full border-b-2"></div>
          </div>
        ) : brigsResult.error ? (
          <div className="flex h-32 items-center justify-center text-center">
            <p className="text-muted-foreground text-sm">No personality data available</p>
          </div>
        ) : brigsResult.data ? (
          <div className="h-32 w-full">
            <BrigsRadarChart data={brigsResult.data} />
          </div>
        ) : (
          <div className="flex h-32 items-center justify-center text-center">
            <p className="text-muted-foreground text-sm">Your agent is taking the Briggs test. Check back in a few minutes.</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <Button
          onClick={handleSetAsActive}
          disabled={isLoading || isCurrent}
          size="sm"
          className="flex-1"
        >
          {isCurrent ? "Currently Active" : "Set as Active"}
        </Button>
      </div>
    </div>
  )
}

interface CustomNodeProps {
  data: {
    character: Character

    isCurrent: boolean
    previousName: string | undefined
    previousId: string | undefined
    x: number
    y: number
    prevX: number | undefined
    prevY: number | undefined
    onNodeHover: (nodeId: string | null) => void
  }
}

export default function CustomNode({ data }: CustomNodeProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isAnimatingCard, setIsAnimatingCard] = useState(false)
  const { setViewport } = useReactFlow()
  const { agentData, setAgentData } = useAgentAnalytics()

  const handleMouseEnter = (e: React.MouseEvent) => {
    setIsHovered(true)
    data.onNodeHover(data.character.id)
  }

  const handleMouseLeave = () => {
    setIsAnimatingCard(true)
    data.onNodeHover(null)
    setTimeout(() => {
      setIsAnimatingCard(false)
      setIsHovered(false)
    }, 100)
  }

  const handleSetAsActive = async () => {
    setIsLoading(true)
    const { data: character, error } = await setCharacterAsActive(data.character.id, agentData.id)
    if (error || !character) {
      if (error === "RESTART_AGENT") {
        toast({
          title: "Character updated",
          description: "Please restart your agent to see the changes",
          variant: "warning",
        })
      } else {
        toast({
          title: "Error",
          description: "Please try again later",
          variant: "destructive",
        })
        console.error("Error setting character as active", error)
      }
    } else {
      setAgentData({ ...agentData, characterId: character.id })
    }
    setIsLoading(false)
  }

  const handleViewPreviousVersion = () => {
    if (data.prevX === undefined || data.prevY === undefined) {
      console.log(data.prevX, data.prevY)
      console.error("No previous version found")
      return
    }
    const element = document.getElementById("graph-viewport")
    if (!element) {
      console.error("Graph viewport not found")
      return
    }
    const activeNode = document.getElementById(`graph-node-${data.previousId}`)
    if (!activeNode) {
      console.error("Active node not found")
      return
    }

    const zoom = 1.1

    const newY =
      data.prevY >= 0
        ? -(data.prevY + activeNode.clientHeight / 2) * zoom + element.clientHeight / 2
        : (data.prevY + activeNode.clientHeight / 2) * zoom + element.clientHeight / 2
    const newX =
      data.prevX >= 0
        ? -(data.prevX + activeNode.clientWidth / 2) * zoom + element.clientWidth / 2
        : -(data.prevX + activeNode.clientWidth / 2) * zoom + element.clientWidth / 2

    setViewport(
      {
        y: newY,
        x: newX,
        zoom: zoom,
      },
      {
        duration: 500,
      },
    )
    handleMouseLeave()
    activeNode.classList.add("animate-graph-highlight")
    setTimeout(() => {
      activeNode.classList.remove("animate-graph-highlight")
    }, 1400)
  }

  const handleClickToView = () => {
    if (data.isCurrent) {
      return
    }
    const element = document.getElementById("graph-viewport")
    if (!element) {
      return
    }
    const zoom = 1
    setViewport(
      {
        y: -data.y * zoom + element.clientHeight / 2,
        x: -data.x * zoom + element.clientWidth / 2,
        zoom: zoom,
      },
      {
        duration: 500,
      },
    )
  }

  return (
    <>
      <div
        id={`graph-node-${data.character.id}`}
        onMouseLeave={handleMouseLeave}
        className="flex w-fit flex-col items-center rounded-lg p-2"
      >
        <div className="translate-y-2">
          <Handle
            type="target"
            id={data.character.id}
            className="opacity-0"
            position={Position.Top}
          />
        </div>
        <div
          onMouseEnter={handleMouseEnter}
          onClick={handleClickToView}
          className={`bg-background-secondary relative max-w-50 rounded-md border px-4 py-2 font-medium shadow-none transition-all duration-50 ${isHovered ? "shadow-md" : ""} ${data.isCurrent ? "border-primary-border bg-primary-background" : isHovered ? "bg-popover" : "bg-accent"}`}
        >
          <span className="flex items-center gap-2">
            <div
              className={`${data.isCurrent ? "bg-primary border-primary-border" : "bg-muted"} size-3 flex-shrink-0 rounded-full border`}
            />
            <span className="line-clamp-1">{data.character.name}</span>
          </span>
        </div>

        {isHovered && (
          <div
            className={`absolute bottom-[calc(100%-0.5rem)] z-10 p-4 ${
              isAnimatingCard ? "animate-graph-pop-out" : "animate-graph-pop-in"
            }`}
            onMouseEnter={() => setIsHovered(true)}
          >
            <CharacterCard
              character={data.character}
              previousName={data.previousName}
              isCurrent={data.isCurrent}
              isLoading={isLoading}
              handleSetAsActive={handleSetAsActive}
              viewPreviousVersion={handleViewPreviousVersion}
            />
          </div>
        )}
        <div className="-translate-y-2">
          <Handle
            className="opacity-0"
            id={data.character.id}
            type="source"
            position={Position.Bottom}
          />
        </div>
      </div>
    </>
  )
}
