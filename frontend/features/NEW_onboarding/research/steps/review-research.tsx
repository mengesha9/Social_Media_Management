import React, { useState } from "react"
import { useResearch } from "../research-provider"
import { Separator } from "@/components/ui/separator"
import {
  BriefcaseIcon,
  Building2Icon,
  ChevronLeftIcon,
  InfoIcon,
  MapPin,
  RulerIcon,
  TagIcon,
  UserIcon,
} from "lucide-react"
import { researchGoalsCheckboxItems } from "@/types/onboarding-goal-object"
import { Button } from "@/components/ui/button"
import { startTrainingNewCharacter } from "@/mutations/agent/startTrainingNewCharacter"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import { z } from "zod"
import { toast } from "@/utils/toast"
import ReferencesModel from "./references-model"
import { useRouter } from "next/navigation"

export default function ReviewResearch() {
  const [isTrainingLoading, setIsTrainingLoading] = useState(false)
  const { fullFormData, handleSetFormStep } = useResearch()
  const router = useRouter()

  const handleBeginTraining = async () => {
    try {
      setIsTrainingLoading(true)
      const { error } = await startTrainingNewCharacter(
        fullFormData as z.infer<typeof researchFullSchema>
      )
      if (error) {
        toast({
          title: "Error",
          description: "Something went wrong, please try again later.",
          variant: "destructive",
        })
        console.error(error)
        return
      }
      toast({
        title: "Implement next step",
        description: "Next we go to a tracking page.",
        variant: "default",
      })
      router.push("/onboarding/curation")
    } catch (error) {
      toast({
        title: "Error",
        description: "Something went wrong, please try again later.",
        variant: "destructive",
      })
      console.error(error)
    } finally {
      setIsTrainingLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">References</h2>
          <p className="text-muted-foreground text-sm">
            Please provide some references for your research.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(3)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          <ReferencesModel>
            <Button onClick={handleBeginTraining} loading={isTrainingLoading}>
              Begin Training
            </Button>
          </ReferencesModel>
        </div>
      </div>
      <Separator className="my-4" />
      <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1 xl:grid-cols-3 2xl:grid-cols-4">
        <div className="flex h-fit flex-col gap-4">
          <div className="h-fit rounded-lg border p-4">
            <h3 className="text-lg font-medium">Basics</h3>
            <div className="mt-2 flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                {fullFormData.personalOrBrand === "personal" ? (
                  <span className="text-muted-foreground flex items-center gap-2 text-sm">
                    <UserIcon className="size-4" />
                    Personal
                  </span>
                ) : (
                  <span className="text-muted-foreground flex items-center gap-2 text-sm">
                    <Building2Icon className="size-4" />
                    Company
                  </span>
                )}
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <TagIcon className="size-4" />
                  {fullFormData.name}
                </span>
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <MapPin className="size-4" />
                  {fullFormData.location || "No location provided"}
                </span>
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <BriefcaseIcon className="size-4" />
                  {fullFormData.industry || "No industry provided"}
                </span>
              </div>
              <Separator />
              {fullFormData.shortDescription && (
                <p className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                  {fullFormData.shortDescription}
                </p>
              )}
              {fullFormData.background &&
                fullFormData.personalOrBrand === "brand" && (
                  <>
                    <Separator />
                    <p className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.background}
                    </p>
                  </>
                )}
              <Separator />
              {fullFormData.serviceDescription && (
                <p className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                  {fullFormData.serviceDescription}
                </p>
              )}
            </div>
          </div>
          <div className="h-fit rounded-lg border p-4">
            <h3 className="text-lg font-medium">Personality</h3>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-right text-xs">
                (0-100)
              </span>
              <Separator />
              <div className="grid grid-cols-2 gap-2">
                <div className="text-muted-foreground flex w-fit flex-col gap-1 text-sm">
                  <span className="flex justify-between gap-4">
                    Humor:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.humorScale}%
                    </span>
                  </span>
                  <span className="flex justify-between gap-4">
                    Sarcasm:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.sarcasmScale}%
                    </span>
                  </span>
                  <span className="flex justify-between gap-4">
                    Imagination:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.imaginationScale}%
                    </span>
                  </span>
                </div>
                <div className="ml-auto flex w-fit flex-col gap-1">
                  <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                    Optimism:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.optimismScale}%
                    </span>
                  </span>
                  <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                    Empathy:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.empathyScale}%
                    </span>
                  </span>
                  <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                    Humility:{" "}
                    <span className="text-muted-foreground font-medium">
                      {fullFormData.humilityScale}%
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="h-fit rounded-lg border p-4">
          <h3 className="text-lg font-medium">Goals</h3>
          <div className="mt-2 flex flex-col gap-2">
            <span className="flex flex-col gap-1">
              {fullFormData.overallGoals.map((goal) => {
                const goalItem = researchGoalsCheckboxItems.find(
                  (item) => item.value === goal
                )
                return (
                  <span
                    key={goal}
                    className="text-muted-foreground flex items-center gap-2 text-sm leading-tight"
                  >
                    {goalItem?.icon}
                    {goalItem?.label}
                  </span>
                )
              })}
            </span>
            {fullFormData.audienceTarget && (
              <>
                <Separator />
                <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                  {fullFormData.audienceTarget}
                </span>
              </>
            )}
            {fullFormData.overallGoals.includes("brand awareness") && (
              <>
                {fullFormData.brandAwarenessFeatures && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.brandAwarenessFeatures}
                    </span>
                  </>
                )}
              </>
            )}
            {fullFormData.overallGoals.includes("sales") && (
              <>
                {fullFormData.productDescription && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.productDescription}
                    </span>
                  </>
                )}
                {fullFormData.productValueProposition && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.productValueProposition}
                    </span>
                  </>
                )}
              </>
            )}
            {fullFormData.overallGoals.includes("funnel") && (
              <>
                {fullFormData.targetFunnel && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.targetFunnel}
                    </span>
                  </>
                )}
              </>
            )}
            {fullFormData.overallGoals.includes("account growth") && (
              <>
                {fullFormData.accountGrowthGoals && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      {fullFormData.accountGrowthGoals}
                    </span>
                  </>
                )}
              </>
            )}
            {fullFormData.additionalGoals && (
              <>
                <Separator />
                <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                  {fullFormData.additionalGoals}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="h-fit rounded-lg border p-4">
          <h3 className="text-lg font-medium">Voice & Tone</h3>
          <div className="mt-1 flex flex-col gap-2">
            <span className="text-muted-foreground flex flex-col gap-1 text-sm leading-tight">
              <span className="flex items-center justify-between gap-1 text-xs">
                <RulerIcon className="size-4 flex-shrink-0" />
                <span>(Character count)</span>
              </span>
              <Separator />
              <span className="flex items-center gap-1">
                Posts: {fullFormData.typicalPostLength[0] * 4} -{" "}
                {fullFormData.typicalPostLength[1] * 4}
              </span>
              <span className="flex items-center gap-1">
                Replies: {fullFormData.typicalReplyLength[0] * 4} -{" "}
                {fullFormData.typicalReplyLength[1] * 4}
              </span>
            </span>
            <Separator />

            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-sm leading-tight">
                Phrases
              </span>
              <Separator />
              {fullFormData.phrases.length > 0 ? (
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  {fullFormData.phrases.map((phrase, index) => (
                    <span
                      key={`${phrase}-${index}`}
                      className="flex items-start gap-2"
                    >
                      <span className="text-muted-foreground flex-shrink-0">
                        -
                      </span>
                      <li className="line-clamp-2 leading-tight">{phrase}</li>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <InfoIcon className="size-4" />
                  No phrases provided
                </span>
              )}
            </div>
            {fullFormData.additionalVoiceInfo && (
              <>
                <Separator />
                <p className="text-muted-foreground line-clamp-5 max-w-full text-sm leading-tight">
                  {fullFormData.additionalVoiceInfo}
                </p>
              </>
            )}
          </div>
        </div>
        <div className="h-fit rounded-lg border p-4">
          <h3 className="text-lg font-medium">Context & References</h3>
          <div className="mt-1 flex flex-col gap-2">
            {fullFormData.mainTwitterAccount && (
              <span className="text-muted-foreground text-sm">
                Main X account: @{fullFormData.mainTwitterAccount}
              </span>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-sm leading-tight">
                Other X Accounts
              </span>
              <Separator />
              {fullFormData.otherTwitterAccounts.length > 0 ? (
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  {fullFormData.otherTwitterAccounts.map((account, index) => (
                    <span
                      key={`${account}-${index}`}
                      className="flex items-start gap-2"
                    >
                      <span className="text-muted-foreground flex-shrink-0">
                        -
                      </span>
                      <li className="line-clamp-1 leading-tight">@{account}</li>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <InfoIcon className="size-4" />
                  No X accounts provided
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-sm leading-tight">
                Websites
              </span>
              <Separator />
              {fullFormData.websites.length > 0 ? (
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  {fullFormData.websites.map((website, index) => (
                    <span
                      key={`${website}-${index}`}
                      className="flex items-start gap-2"
                    >
                      <span className="text-muted-foreground flex-shrink-0">
                        -
                      </span>
                      <li className="line-clamp-1 leading-tight">{website}</li>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <InfoIcon className="size-4" />
                  No websites provided
                </span>
              )}
            </div>
            {fullFormData.additionalReferencesInfo && (
              <>
                <Separator />
                <p className="text-muted-foreground line-clamp-5 max-w-full text-sm leading-tight">
                  {fullFormData.additionalReferencesInfo}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
