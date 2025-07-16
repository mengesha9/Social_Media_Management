import React, { ReactElement, cloneElement } from "react"
import { useResearch } from "../twitter/research/research-provider"
import { getPlatformConfig, PlatformFieldConfig } from "./platform-config"

interface PlatformFieldWrapperProps {
  fieldName: string
  stepName: "basicInformation" | "goals" | "voice" | "references"
  children: ReactElement
}

export default function PlatformFieldWrapper({
  fieldName,
  stepName,
  children,
}: PlatformFieldWrapperProps) {
  const { platform } = useResearch()
  const config = getPlatformConfig(platform)
  const fieldConfig: PlatformFieldConfig = config[stepName].fields[fieldName]

  if (!fieldConfig?.show) {
    return null
  }

  // If we have custom labels or placeholders, clone the child element with updated props
  if (fieldConfig.label || fieldConfig.placeholder) {
    const enhancedChild = cloneElement(children, {
      fieldConfig,
      platformLabel: fieldConfig.label,
      platformPlaceholder: fieldConfig.placeholder,
    } as any)
    return enhancedChild
  }

  return children
}
