interface ActiveAgentsCardProps {
  runningAgentsCount: number
}

export const ActiveAgentsCard = ({ runningAgentsCount }: ActiveAgentsCardProps) => {
  return (
    <div className="flex max-w-[160px] flex-col items-start">
      <span className="text-muted-foreground mb-1 text-sm whitespace-nowrap">Active Agents</span>
      <div className="bg-success-background/50 text-success border-success-border/50 mt-1 mb-1 w-[88px] rounded-full border py-0.5 text-center text-base font-medium">
        {runningAgentsCount}
      </div>
      <p className="text-muted-foreground/80 text-xs leading-relaxed">
        Learning & evolving with every interaction
      </p>
    </div>
  )
}
