import { EvolutionCard } from "./evolution-card"
import { AgentInfo } from "@/types/agent"
import { CharacterEvolution } from "@/fetches/agent/getCharacterEvolution"

interface EvolutionCardWrapperProps {
  agent: AgentInfo<{ withCredentials: true }>
  evolutionData?: CharacterEvolution[]
}

export function EvolutionCardWrapper({ agent, evolutionData }: EvolutionCardWrapperProps) {
  return <EvolutionCard agent={agent} evolutionData={evolutionData} />
} 