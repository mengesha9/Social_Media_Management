"use client"

import React from "react"

import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import { Skeleton } from "@/components/ui/skeleton"

import { Template } from "@/lib/types/template"

interface CharacterSectionProps {
  title: string
  content: string[] | string
}

const CharacterSection = ({ title, content }: CharacterSectionProps) => {
  if (typeof content === "string") {
    return (
      <div className="flex flex-col gap-2">
        <StandardHeader title={title} size="sm" />
        <div className="text-base text-gray-700">{content}</div>
      </div>
    )
  }

  const firstThree = content.slice(0, 3)
  const remaining = content.length - 3

  return (
    <div className="flex flex-col gap-2">
      <StandardHeader title={title} size="sm" />
      <div className="flex flex-col gap-2">
        {firstThree.map((item, index) => (
          <div key={index} className="text-base text-gray-700">
            {item}
          </div>
        ))}
        {remaining > 0 && (
          <div className="text-sm text-gray-500">+{remaining} more</div>
        )}
      </div>
    </div>
  )
}

const DisplayContent = ({
  template,
  isLoading,
}: {
  template: Template | null
  isLoading: boolean
}) => {
  if (isLoading) {
    return (
      <SectionLayout flexDirection="column" className="gap-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </SectionLayout>
    )
  }

  if (!template) {
    return null
  }

  const characterData = template.character?.Data

  return (
    <SectionLayout flexDirection="column" className="gap-6">
      {characterData?.Bio && characterData.Bio.length > 0 && (
        <CharacterSection title="Biography" content={characterData.Bio} />
      )}

      {characterData?.Knowledge && characterData.Knowledge.length > 0 && (
        <CharacterSection
          title="Knowledge & Expertise"
          content={characterData.Knowledge}
        />
      )}

      {characterData?.Adjectives && characterData.Adjectives.length > 0 && (
        <CharacterSection
          title="Characteristics"
          content={characterData.Adjectives}
        />
      )}

      {characterData?.Clients && characterData.Clients.length > 0 && (
        <CharacterSection title="Clients" content={characterData.Clients} />
      )}

      {characterData?.LinkedIn && (
        <CharacterSection title="LinkedIn" content={characterData.LinkedIn} />
      )}

      {template.details?.content && template.details.content.length > 0 && (
        <>
          <StandardHeader title="Additional Details" size="sm" />
          {template.details.content.map((content, index) => {
            if (content.type === "text") {
              return (
                <div key={index} className="flex flex-col gap-2">
                  <StandardHeader title={content.header} size="xs" />
                  <div className="text-base text-gray-700">{content.text}</div>
                </div>
              )
            }
            return null
          })}
        </>
      )}
    </SectionLayout>
  )
}

export default DisplayContent
