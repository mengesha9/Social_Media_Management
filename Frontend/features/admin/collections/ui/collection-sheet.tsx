"use client"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ProcessingStepSlug,
  useCollection,
} from "@/context/admin/collection-provider"
import { X } from "lucide-react"

type ProcessingStep = {
  id: number
  name: string
  description: string
  slug: ProcessingStepSlug
}

const processingSteps: ProcessingStep[] = [
  {
    id: 1,
    name: "Processing",
    description: "Processing the user's data",
    slug: "processing",
  },
  {
    id: 2,
    name: "Review 1",
    description: "Reviewing the curation",
    slug: "review-1",
  },
  {
    id: 3,
    name: "Review 2",
    description: "Reviewing the curation",
    slug: "review-2",
  },
  {
    id: 4,
    name: "Dashboard",
    description: "Adding the user to the dashboard",
    slug: "dashboard",
  },
]

export default function CollectionSheet() {
  const {
    userSheet,
    processSheet,
    setUserSheet,
    processingStep,
    setProcessingStep,
    activeCollection,
    setProcessSheet,
    characterSheet,
    setCharacterSheet,
    agentSheet,
    setAgentSheet,
  } = useCollection()

  if (
    (activeCollection === "user-collection" && !userSheet) ||
    (activeCollection === "processing-collection" && !processSheet) ||
    (activeCollection === "character-collection" && !characterSheet) ||
    (activeCollection === "agent-collection" && !agentSheet)
  ) {
    return null
  }

  const closeSheet = () => {
    setUserSheet(null)
    setProcessSheet(null)
    setCharacterSheet(null)
    setAgentSheet(null)
  }

  const collectionTitle =
    activeCollection === "user-collection" ? "User" : "Process"

  return (
    <div
      className="fixed top-0 left-0 z-50 h-screen w-screen bg-black/50"
      onClick={closeSheet}
    >
      <div className="relative h-full w-full">
        <div
          className="absolute top-0 right-0 m-3 h-[calc(100vh-1.5rem)] w-[400px] rounded-md bg-white"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-gray-200 p-3">
            <h1 className="text-md font-medium">{collectionTitle} Sheet</h1>
            <Button variant="outline" size="icon-sm" onClick={closeSheet}>
              <X />
            </Button>
          </div>
          {activeCollection === "user-collection" && (
            <div className="p-3">
              <p>{userSheet?.fullName}</p>
              <p>{userSheet?.email}</p>
              <p>{userSheet?.timezone}</p>
              <p>{userSheet?.createdAt.toLocaleDateString()}</p>
              <p>{userSheet?.plan}</p>
            </div>
          )}
          {activeCollection === "processing-collection" && (
            <div className="p-3">
              <p>{processSheet?.userId}</p>
              <p>{processSheet?.agentId}</p>
              <p>{processSheet?.step}</p>
              <p>{processSheet?.createdAt.toLocaleDateString()}</p>
              <p>{processSheet?.updatedAt.toLocaleDateString()}</p>
            </div>
          )}
          {activeCollection === "character-collection" && (
            <div className="p-3">
              <p>{characterSheet?.id}</p>
              <p>{characterSheet?.adjectives}</p>
              <p>{characterSheet?.bio}</p>
              <p>{characterSheet?.knowledge}</p>
              <p>{characterSheet?.lore}</p>
              <p>{characterSheet?.generalStyle}</p>
              <p>{characterSheet?.chatStyle}</p>
              <p>{characterSheet?.postStyle}</p>
              <p>{characterSheet?.topics}</p>
              <p>{characterSheet?.postExamples}</p>
              <p>{characterSheet?.plugins}</p>
              <p>
                {characterSheet?.messageExamples?.map(
                  (example) => `${example.user}: ${example.content.text}`
                )}
              </p>
              <p>{characterSheet?.systemPrompt}</p>
            </div>
          )}
          {activeCollection === "agent-collection" && (
            <div className="p-3">
              <p>{agentSheet?.id}</p>
              <p>{agentSheet?.name}</p>
              <p>{agentSheet?.userId}</p>
              <p>{agentSheet?.characterId}</p>
              <p>{agentSheet?.clients}</p>
              <p>{agentSheet?.modelProvider}</p>
              <p>{agentSheet?.voiceModel}</p>
              <p>{agentSheet?.createdAt.toLocaleDateString()}</p>
              <p>{agentSheet?.updatedAt.toLocaleDateString()}</p>
            </div>
          )}
          {activeCollection === "processing-collection" && (
            <div className="flex flex-col gap-2 p-3">
              {processingSteps.map((step) => (
                <div
                  key={step.id}
                  className="flex items-center justify-between gap-2"
                >
                  <div>
                    <p>{step.name}</p>
                    <p>{step.description}</p>
                  </div>
                  <Checkbox
                    checked={processingStep[step.slug]}
                    onCheckedChange={() =>
                      setProcessingStep({
                        ...processingStep,
                        [step.slug]: !processingStep[step.slug],
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
