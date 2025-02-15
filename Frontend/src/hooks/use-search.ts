import { useEffect, useState } from "react"

import { Template } from "@/lib/types/template"
import { Agent } from "@/lib/types/dbFetches"

interface UseSearchProps {
  templates?: Template[]
  agents?: Agent[]
}

export const useSearch = ({ templates, agents }: UseSearchProps) => {
  const [search, setSearch] = useState("")
  const [filteredTemplates, setFilteredTemplates] = useState(templates)
  const [filteredAgents, setFilteredAgents] = useState(agents)

  useEffect(() => {
    if (templates && search) {
      const filteredTemplates = templates.filter((template) =>
        template.name.toLowerCase().includes(search.toLowerCase())
      )
      setFilteredTemplates(filteredTemplates)
    } else {
      setFilteredTemplates(templates)
    }
  }, [templates, search])

  useEffect(() => {
    if (agents && search) {
      const filteredAgents = agents.filter((agent) =>
        agent.name.toLowerCase().includes(search.toLowerCase())
      )
      setFilteredAgents(filteredAgents)
    } else {
      setFilteredAgents(agents)
    }
  }, [agents, search])

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value)
  }

  return {
    search,
    setSearch,
    handleSearch,
    filteredTemplates,
    filteredAgents,
  }
}
