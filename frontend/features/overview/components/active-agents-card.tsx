interface ActiveAgentsCardProps {
  runningAgentsCount: number
}

export const ActiveAgentsCard = ({ runningAgentsCount }: ActiveAgentsCardProps) => {
  return (
    <div className="flex flex-col items-start max-w-[160px]">
      <span className="text-sm text-muted-foreground mb-1 whitespace-nowrap">Active Agents</span>
      <div className="bg-success-background/50 text-success border border-success-border/50 rounded-full w-[88px] py-0.5 mt-1 text-center font-medium text-base mb-1">
        {runningAgentsCount}
      </div>
      <p className="text-xs text-muted-foreground/80 leading-relaxed">
        Learning & evolving with every interaction
      </p>
    </div>
  )
}