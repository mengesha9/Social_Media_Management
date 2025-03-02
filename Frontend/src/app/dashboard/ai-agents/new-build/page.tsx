"use client"

import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { z } from "zod"

import { getAgent, getTemplate } from "@/hooks/agents/fetches"
import { buildSchema } from "@/hooks/agents/zod"

import { useProgress } from "@/store/agents/use-progress"

import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import FormMenu from "@/components/agents/new-build/form/form-menu"
import FormContent from "@/components/agents/new-build/form/form-content"
import BuildHeader from "@/components/agents/new-build/ui/build-header"
import BuildWrapper from "@/components/agents/new-build/ui/build-wrapper"

export default function Page() {
  const searchParams = useSearchParams()
  const step = searchParams.get("step")
  const templateId = searchParams.get("templateId")
  const agentId = searchParams.get("agentId")
  const mode: "build" | "clone" | "modify" = templateId
    ? "clone"
    : agentId
      ? "modify"
      : "build"

  const [defaultValues, setDefaultValues] = useState<
    z.infer<typeof buildSchema> | undefined
  >(undefined)
  const [isLoading, setIsLoading] = useState(true)
  const { setIsSubmitting } = useProgress()

  const fetchData = useCallback(async () => {
    if (templateId) {
      const data = await getTemplate(templateId)
      return data.data
    } else if (agentId) {
      const data = await getAgent(agentId)
      return data.data
    }
    return undefined
  }, [templateId, agentId])

  useEffect(() => {
    fetchData().then((data) => {
      setDefaultValues(data)
      setIsLoading(false)
    })
  }, [fetchData])

  useEffect(() => {
    setIsSubmitting(false)
  }, [step, setIsSubmitting])

  if (isLoading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <Logo href="/dashboard/ai-agents" />
      </div>
    )
  }

  return (
    <PageLayout>
      <SectionLayout
        flexDirection="row"
        className="justify-between items-center z-50"
        horizontalPadding="none"
      >
        <Logo href="/dashboard/ai-agents" />
        <AgentNavigation />
      </SectionLayout>
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className="mt-12"
      >
        <BuildHeader step={parseInt(step || "0")} />
        <BuildWrapper>
          <FormMenu
            step={parseInt(step || "0")}
            templateId={templateId || undefined}
            agentId={agentId || undefined}
          />
          <FormContent
            step={parseInt(step || "0")}
            defaultValues={defaultValues}
            mode={mode as "clone" | "modify" | "build"}
            templateId={templateId || undefined}
            agentId={agentId || undefined}
          />
        </BuildWrapper>
      </SectionLayout>
    </PageLayout>
  )
}
