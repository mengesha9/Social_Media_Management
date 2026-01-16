import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { trackOnboardingStep } from "@/lib/posthog-product-events"
import { startTrainingNewCharacter } from "@/mutations/agent/startTrainingNewCharacter"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import researchGoalsCheckboxItems from "@/types/onboarding-goal-object"
import { clearAgentResearchData } from "@/utils/local-storage"
import { toast } from "@/utils/toast"
import {
  BriefcaseIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  MapPin,
  RulerIcon,
  TagIcon,
  UserIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { z } from "zod"
import { getPlatformConfig } from "../../configuration/platform-config"
import { useResearch } from "../research-provider"
import ReviewModal from "./review-modal"

export default function ReviewResearch() {
  const [isTrainingLoading, setIsTrainingLoading] = useState(false)
  const { fullFormData, handleSetFormStep, platform, agentId, clearResearchData, inviteToken } =
    useResearch()
  const router = useRouter()
  const config = getPlatformConfig(platform)

  const handleBeginTraining = async () => {
    try {
      setIsTrainingLoading(true)
      const { error } = await startTrainingNewCharacter(
        fullFormData as z.infer<typeof researchFullSchema>,
        agentId,
      )
      if (error) {
        toast({
          title: "Error",
          description: "Something went wrong, please try again later.",
          variant: "destructive",
        })
        return
      }
      // Clear research data for this platform/agent when training starts successfully
      clearResearchData()
      clearAgentResearchData(agentId)
      // Track research step completion
      trackOnboardingStep("research", "completed", agentId)
      const inviteParam = inviteToken ? `?invite=${inviteToken}` : ""
      router.push(`/build-agent/${agentId}/curation${inviteParam}`)
    } catch (error) {
      toast({
        title: "Error",
        description: "Something went wrong, please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsTrainingLoading(false)
    }
  }

  // Get dynamic labels and settings from platform config
  const getFieldConfig = (stepName: keyof typeof config, fieldName: string) => {
    return config[stepName]?.fields?.[fieldName] || { show: true }
  }

  const getPostLabel = () => {
    const postConfig = getFieldConfig("voice", "typicalPostLength")
    return postConfig.label || (platform === "twitter" ? "Tweets" : "Posts")
  }

  const getReplyLabel = () => {
    const replyConfig = getFieldConfig("voice", "typicalReplyLength")
    return replyConfig.label || (platform === "twitter" ? "Replies" : "Comments")
  }

  const getMainAccountLabel = () => {
    const mainAccountConfig = getFieldConfig("references", "mainTwitterAccount")
    return mainAccountConfig.label || "Main Account"
  }

  const getOtherAccountsLabel = () => {
    const otherAccountsConfig = getFieldConfig("references", "otherTwitterAccounts")
    return otherAccountsConfig.label || "Other Accounts"
  }

  const shouldShowField = (stepName: keyof typeof config, fieldName: string) => {
    const fieldConfig = getFieldConfig(stepName, fieldName)
    return fieldConfig.show !== false
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Review</h2>
          <p className="text-muted-foreground text-sm">
            Please review the information you have provided.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(4)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          <ReviewModal>
            <Button
              onClick={handleBeginTraining}
              loading={isTrainingLoading}
              className="text-primary-foreground"
            >
              Save & Continue
              <ChevronRightIcon className="size-4" />
            </Button>
          </ReviewModal>
        </div>
      </div>
      <Separator />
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
                {/* LinkedIn professional fields */}
                {platform === "linkedin" && (
                  <>
                    {(fullFormData as any).professionalTitle && (
                      <span className="text-muted-foreground flex items-center gap-2 text-sm">
                        <BriefcaseIcon className="size-4" />
                        {(fullFormData as any).professionalTitle}
                      </span>
                    )}
                    {(fullFormData as any).companyOrOrganization && (
                      <span className="text-muted-foreground flex items-center gap-2 text-sm">
                        <Building2Icon className="size-4" />
                        {(fullFormData as any).companyOrOrganization}
                      </span>
                    )}
                    {(fullFormData as any).yearsOfExperience && (
                      <span className="text-muted-foreground flex items-center gap-2 text-sm">
                        <UserIcon className="size-4" />
                        {(fullFormData as any).yearsOfExperience} years experience
                      </span>
                    )}
                  </>
                )}
              </div>
              <Separator />
              {fullFormData.shortDescription && (
                <p className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                  {fullFormData.shortDescription}
                </p>
              )}
              {fullFormData.background && fullFormData.personalOrBrand === "brand" && (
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
              <span className="text-muted-foreground text-right text-xs">(0-100)</span>
              <Separator />
              <div className="grid grid-cols-2 gap-2">
                <div className="text-muted-foreground flex w-fit flex-col gap-1 text-sm">
                  {shouldShowField("voice", "humorScale") && (
                    <span className="flex justify-between gap-4">
                      Humor:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.humorScale}%
                      </span>
                    </span>
                  )}
                  {shouldShowField("voice", "sarcasmScale") && (
                    <span className="flex justify-between gap-4">
                      Sarcasm:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.sarcasmScale}%
                      </span>
                    </span>
                  )}
                  {shouldShowField("voice", "imaginationScale") && (
                    <span className="flex justify-between gap-4">
                      Imagination:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.imaginationScale}%
                      </span>
                    </span>
                  )}
                </div>
                <div className="ml-auto flex w-fit flex-col gap-1">
                  {shouldShowField("voice", "optimismScale") && (
                    <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                      Optimism:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.optimismScale}%
                      </span>
                    </span>
                  )}
                  {shouldShowField("voice", "empathyScale") && (
                    <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                      Empathy:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.empathyScale}%
                      </span>
                    </span>
                  )}
                  {shouldShowField("voice", "humilityScale") && (
                    <span className="text-muted-foreground flex justify-between gap-4 text-sm">
                      Humility:{" "}
                      <span className="text-muted-foreground font-medium">
                        {fullFormData.humilityScale}%
                      </span>
                    </span>
                  )}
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
                const goalItem = researchGoalsCheckboxItems.find((item) => item.value === goal)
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
            {/* LinkedIn goals fields */}
            {platform === "linkedin" && (
              <>
                {(fullFormData as any).thoughtLeadershipFocus && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Thought Leadership Focus:</strong>{" "}
                      {(fullFormData as any).thoughtLeadershipFocus}
                    </span>
                  </>
                )}
                {(fullFormData as any).professionalObjectives && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Professional Objectives:</strong>{" "}
                      {(fullFormData as any).professionalObjectives}
                    </span>
                  </>
                )}
                {(fullFormData as any).contentStrategy && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Content Strategy:</strong> {(fullFormData as any).contentStrategy}
                    </span>
                  </>
                )}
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
                <span>(Word count)</span>
              </span>
              <Separator />
              {shouldShowField("voice", "typicalPostLength") && (
                <span className="flex items-center gap-1">
                  {getPostLabel()}: {fullFormData.typicalPostLength[0]} -{" "}
                  {fullFormData.typicalPostLength[1]} words
                </span>
              )}
              {shouldShowField("voice", "typicalReplyLength") &&
                fullFormData.typicalReplyLength && (
                  <span className="flex items-center gap-1">
                    {getReplyLabel()}: {fullFormData.typicalReplyLength[0]} -{" "}
                    {fullFormData.typicalReplyLength[1]} words
                  </span>
                )}
            </span>
            <Separator />

            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-sm leading-tight">Phrases</span>
              <Separator />
              {fullFormData.phrases.length > 0 ? (
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  {fullFormData.phrases.map((phrase, index) => (
                    <span key={`${phrase}-${index}`} className="flex items-start gap-2">
                      <span className="text-muted-foreground flex-shrink-0">-</span>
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
            {/* LinkedIn voice fields */}
            {platform === "linkedin" && (
              <>
                {(fullFormData as any).communicationApproach && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Communication Approach:</strong>{" "}
                      {(fullFormData as any).communicationApproach}
                    </span>
                  </>
                )}
                {(fullFormData as any).professionalTone && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Professional Tone:</strong> {(fullFormData as any).professionalTone}
                    </span>
                  </>
                )}
                {(fullFormData as any).contentTypes && (
                  <>
                    <Separator />
                    <span className="text-muted-foreground line-clamp-3 text-sm leading-tight">
                      <strong>Content Types:</strong> {(fullFormData as any).contentTypes}
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Reddit Communities Section */}
        {platform === "reddit" && (
          <div className="h-fit rounded-lg border p-4">
            <h3 className="text-lg font-medium">Communities</h3>
            <div className="mt-2 flex flex-col gap-2">
              {/* Target Subreddits */}
              {fullFormData.targetSubreddits && fullFormData.targetSubreddits.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-sm font-medium">
                    Target Subreddits
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {fullFormData.targetSubreddits.map((subreddit: string, index: number) => (
                      <span
                        key={`${subreddit}-${index}`}
                        className="text-muted-foreground bg-muted rounded px-2 py-0.5 text-sm"
                      >
                        r/{subreddit}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Discovery Settings */}
              <Separator />
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-sm">
                  Sort by: <span className="font-medium">{fullFormData.sortBy || "hot"}</span>
                </span>
                <span className="text-muted-foreground text-sm">
                  Avoid NSFW:{" "}
                  <span className="font-medium">{fullFormData.avoidNSFW ? "Yes" : "No"}</span>
                </span>
                <span className="text-muted-foreground text-sm">
                  Engagement Level:{" "}
                  <span className="font-medium capitalize">
                    {fullFormData.engagementLevel || "medium"}
                  </span>
                </span>
              </div>

              {/* Community Settings */}
              <Separator />
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-sm">
                  Posts:{" "}
                  <span className="font-medium capitalize">{fullFormData.postsMode || "auto"}</span>
                  {fullFormData.postsMode !== "off" && (
                    <span className="font-medium"> ({fullFormData.postsMaxPerWeek || 7}/week)</span>
                  )}
                </span>
                <span className="text-muted-foreground text-sm">
                  Comments:{" "}
                  <span className="font-medium capitalize">
                    {fullFormData.commentsMode || "auto"}
                  </span>
                  {fullFormData.commentsMode !== "off" && (
                    <span className="font-medium">
                      {" "}
                      ({fullFormData.commentsMaxPerWeek || 21}/week)
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground text-sm">
                  Upvotes:{" "}
                  <span className="font-medium">
                    {(fullFormData as any).upvotesEnabled !== false ? "Enabled" : "Disabled"}
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="h-fit rounded-lg border p-4">
          <h3 className="text-lg font-medium">Context & References</h3>
          <div className="mt-1 flex flex-col gap-2">
            {shouldShowField("references", "mainTwitterAccount") &&
              fullFormData.mainTwitterAccount && (
                <span className="text-muted-foreground text-sm">
                  {getMainAccountLabel()}: @{fullFormData.mainTwitterAccount}
                </span>
              )}
            {shouldShowField("references", "otherTwitterAccounts") && (
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-sm leading-tight">
                  {getOtherAccountsLabel()}
                </span>
                <Separator />
                {fullFormData.otherTwitterAccounts.length > 0 ? (
                  <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                    {fullFormData.otherTwitterAccounts.map((account, index) => (
                      <span key={`${account}-${index}`} className="flex items-start gap-2">
                        <span className="text-muted-foreground flex-shrink-0">-</span>
                        <li className="line-clamp-1 leading-tight">@{account}</li>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground flex items-center gap-2 text-sm">
                    <InfoIcon className="size-4" />
                    No {getOtherAccountsLabel().toLowerCase()} provided
                  </span>
                )}
              </div>
            )}
            {/* LinkedIn URL for LinkedIn agents */}
            {platform === "linkedin" &&
              shouldShowField("references", "linkedinUrl") &&
              fullFormData.linkedinUrl && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-sm leading-tight">
                    LinkedIn Profile
                  </span>
                  <Separator />
                  <span className="text-muted-foreground flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground flex-shrink-0">-</span>
                    <a
                      href={fullFormData.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="line-clamp-1 leading-tight text-blue-500 hover:underline"
                    >
                      {fullFormData.linkedinUrl.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  </span>
                </div>
              )}
            {/* LinkedIn influencers for LinkedIn agents */}
            {platform === "linkedin" &&
              shouldShowField("references", "linkedinInfluencers") &&
              (fullFormData as any).linkedinInfluencers && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-sm leading-tight">
                    LinkedIn Influencers
                  </span>
                  <Separator />
                  <span className="text-muted-foreground text-sm">
                    {(fullFormData as any).linkedinInfluencers}
                  </span>
                </div>
              )}
            {/* People to emulate for LinkedIn agents */}
            {platform === "linkedin" &&
              shouldShowField("references", "peopleToEmulate") &&
              (fullFormData as any).peopleToEmulate && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-sm leading-tight">
                    Professional Role Models
                  </span>
                  <Separator />
                  <span className="text-muted-foreground text-sm">
                    {(fullFormData as any).peopleToEmulate}
                  </span>
                </div>
              )}
            {/* Competitors for LinkedIn agents */}
            {platform === "linkedin" &&
              shouldShowField("references", "competitors") &&
              (fullFormData as any).competitors && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-sm leading-tight">Competitors</span>
                  <Separator />
                  <span className="text-muted-foreground text-sm">
                    {(fullFormData as any).competitors}
                  </span>
                </div>
              )}
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground text-sm leading-tight">Websites</span>
              <Separator />
              {fullFormData.websites.length > 0 ? (
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  {fullFormData.websites.map((website, index) => (
                    <span key={`${website}-${index}`} className="flex items-start gap-2">
                      <span className="text-muted-foreground flex-shrink-0">-</span>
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
