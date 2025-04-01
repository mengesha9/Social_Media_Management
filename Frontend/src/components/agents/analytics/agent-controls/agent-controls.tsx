"use client"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { createClient } from "@/lib/utils/supabase/client"
import { fetchWithAuthClient } from "@/lib/utils/supabase/fetchWithAuthClient"
import {
  ArrowPathIcon,
  ChatBubbleLeftIcon,
  ChatBubbleLeftRightIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { CheckIcon, XIcon } from "lucide-react"
import { useState } from "react"

export default function AgentControls() {
  const { agentData, user } = useAgentAnalytics()
  const [agentPostFrequencySettings, setAgentPostFrequencySettings] = useState({
    postFrequency: agentData.agentBehaviorLimits.postFrequency,
    replyFrequency: agentData.agentBehaviorLimits.replyFrequency,
    repostFrequency: agentData.agentBehaviorLimits.repostFrequency,
    likeFrequency: agentData.agentBehaviorLimits.likeFrequency,
  })

  const handleHitEliza = async () => {
    const res = await fetchWithAuthClient(
      `${process.env.NEXT_PUBLIC_GO_API_URL}/user/agent/${agentData.id}/update/behavior-settings`,
      {
        method: "POST",
        body: JSON.stringify({
          agentId: agentData.id,
          behaviorSettings: agentPostFrequencySettings,
        }),
      }
    )
    console.log(res.status)
  }

  return (
    <div className="w-full flex-grow mx-auto">
      <h1 className="text-2xl font-semibold">Behavior Settings</h1>
      <h3 className="text-sm text-muted-foreground">
        Configure what your agent will and will not do, and how frequently it
        will take actions
      </h3>
      <div className="grid grid-cols-3 gap-4 mt-8">
        <AgentApprovalSettings
          initialSettings={agentData.agentBehaviorLimits}
        />
        <AgentPostFrequencySettings />
        <div className="px-4 py-3 border rounded-lg">
          This is going to have like projections. So basically, it will have
          whatever the previous 24 hours of activity was, and then it will
          forecast like if you increase post frequency, it will say 10 posts
          over the last 24 hours, and this will increase by 2-4 posts per 24
          hours.
          <Button variant="outline" onClick={handleHitEliza}>
            <ArrowPathIcon className="w-4 h-4" />
            Hit eliza
          </Button>
        </div>
      </div>
    </div>
  )
}

const AgentPostFrequencySettings = () => {
  const [agentSettings, setAgentSettings] = useState({
    postFrequency: [5, 10],
    replyFrequency: [5, 10],
    repostFrequency: [10, 25],
    likeFrequency: [10, 25],
  })
  return (
    <div className="px-5 py-4 border rounded-lg flex flex-col gap-8">
      <div className="flex flex-col">
        <div className="flex justify-between items-center">
          <div className="flex gap-2 items-start">
            <ChatBubbleLeftIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
            <div>
              <h4 className="font-medium">Post frequency</h4>
              <p className="text-xs text-muted-foreground mb-4">
                Configure how frequently your agent will post per day.
              </p>
            </div>
          </div>
          <div className="w-16 text-center py-1 text-sm font-medium border rounded-lg pointer-events-none select-none">
            {agentSettings.postFrequency[0]} - {agentSettings.postFrequency[1]}
          </div>
        </div>
        <div className="w-11/12 mx-auto">
          <Slider
            value={agentSettings.postFrequency}
            onValueChange={(value) =>
              setAgentSettings({ ...agentSettings, postFrequency: value })
            }
            minStepsBetweenThumbs={4}
            max={20}
            min={1}
            step={1}
            twoThumbs
            displayBoundaries
          />
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between items-center">
          <div className="flex gap-2 items-start">
            <ChatBubbleLeftRightIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
            <div>
              <h4 className="font-medium">Reply frequency</h4>
              <p className="text-xs text-muted-foreground mb-4">
                Configure how frequently your agent will reply per day.
              </p>
            </div>
          </div>
          <div className="w-16 text-center py-1 text-sm font-medium border rounded-lg pointer-events-none select-none">
            {agentSettings.replyFrequency[0]} -{" "}
            {agentSettings.replyFrequency[1]}
          </div>
        </div>
        <div className="w-11/12 mx-auto">
          <Slider
            value={agentSettings.replyFrequency}
            onValueChange={(value) =>
              setAgentSettings({ ...agentSettings, replyFrequency: value })
            }
            minStepsBetweenThumbs={4}
            max={20}
            min={1}
            step={1}
            twoThumbs
            displayBoundaries
          />
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between items-center">
          <div className="flex gap-2 items-start">
            <ArrowPathIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
            <div>
              <h4 className="font-medium">Repost frequency</h4>
              <p className="text-xs text-muted-foreground mb-4">
                Configure how frequently your agent will repost per day.
              </p>
            </div>
          </div>
          <div className="w-16 text-center py-1 text-sm font-medium border rounded-lg pointer-events-none select-none">
            {agentSettings.repostFrequency[0]} -{" "}
            {agentSettings.repostFrequency[1]}
          </div>
        </div>
        <div className="w-11/12 mx-auto">
          <Slider
            value={agentSettings.repostFrequency}
            onValueChange={(value) =>
              setAgentSettings({ ...agentSettings, repostFrequency: value })
            }
            minStepsBetweenThumbs={5}
            max={40}
            min={1}
            step={1}
            twoThumbs
            displayBoundaries
          />
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between items-center">
          <div className="flex gap-2 items-start">
            <HeartIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
            <div>
              <h4 className="font-medium">Like frequency</h4>
              <p className="text-xs text-muted-foreground mb-4">
                Configure how frequently your agent will like per day.
              </p>
            </div>
          </div>
          <div className="w-16 text-center py-1 text-sm font-medium border rounded-lg pointer-events-none select-none">
            {agentSettings.likeFrequency[0]} - {agentSettings.likeFrequency[1]}
          </div>
        </div>
        <div className="w-11/12 mx-auto">
          <Slider
            value={agentSettings.likeFrequency}
            onValueChange={(value) =>
              setAgentSettings({ ...agentSettings, likeFrequency: value })
            }
            minStepsBetweenThumbs={6}
            max={50}
            min={1}
            step={1}
            twoThumbs
            displayBoundaries
          />
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-6">
        <Button variant="outline">Undo changes</Button>
        <Button>Save changes</Button>
      </div>
    </div>
  )
}

const AgentApprovalSettings = ({
  initialSettings,
}: {
  initialSettings: {
    requiresPostApproval: boolean
    requiresReplyApproval: boolean
    requiresRepostApproval: boolean
    requiresLikeApproval: boolean
  }
}) => {
  const { handleUpdateAgentApprovalSettings } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const [agentApprovalSettings, setAgentApprovalSettings] = useState({
    requiresPostApproval: initialSettings.requiresPostApproval,
    requiresReplyApproval: initialSettings.requiresReplyApproval,
    requiresRepostApproval: initialSettings.requiresRepostApproval,
    requiresLikeApproval: initialSettings.requiresLikeApproval,
  })

  const hasStateChanged =
    agentApprovalSettings.requiresPostApproval !==
      initialSettings.requiresPostApproval ||
    agentApprovalSettings.requiresReplyApproval !==
      initialSettings.requiresReplyApproval ||
    agentApprovalSettings.requiresRepostApproval !==
      initialSettings.requiresRepostApproval ||
    agentApprovalSettings.requiresLikeApproval !==
      initialSettings.requiresLikeApproval

  return (
    <div className="px-5 py-4 border rounded-lg flex flex-col gap-8">
      <div className="grid grid-cols-4">
        <div className="col-span-3 flex items-start gap-2">
          <ChatBubbleLeftIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
          <div>
            <h4 className="font-medium">Auto post</h4>
            <p className="text-xs text-muted-foreground">
              If disabled, this agent will require approval before posting.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <Switch
            checked={agentApprovalSettings.requiresPostApproval}
            onCheckedChange={(value) =>
              setAgentApprovalSettings({
                ...agentApprovalSettings,
                requiresPostApproval: value,
              })
            }
          />
        </div>
      </div>
      <div className="grid grid-cols-4">
        <div className="col-span-3 flex items-start gap-2">
          <ChatBubbleLeftRightIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
          <div>
            <h4 className="font-medium">Auto reply</h4>
            <p className="text-xs text-muted-foreground">
              If disabled, this agent will require approval before replying to
              other posts.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <Switch
            checked={agentApprovalSettings.requiresReplyApproval}
            onCheckedChange={(value) =>
              setAgentApprovalSettings({
                ...agentApprovalSettings,
                requiresReplyApproval: value,
              })
            }
          />
        </div>
      </div>
      <div className="grid grid-cols-4">
        <div className="col-span-3 flex items-start gap-2">
          <ArrowPathIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
          <div>
            <h4 className="font-medium">Auto repost</h4>
            <p className="text-xs text-muted-foreground">
              If disabled, this agent will require approval before reposting
              other posts.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <Switch
            checked={agentApprovalSettings.requiresRepostApproval}
            onCheckedChange={(value) =>
              setAgentApprovalSettings({
                ...agentApprovalSettings,
                requiresRepostApproval: value,
              })
            }
          />
        </div>
      </div>
      <div className="grid grid-cols-4">
        <div className="col-span-3 flex items-start gap-2">
          <HeartIcon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
          <div>
            <h4 className="font-medium">Auto like</h4>
            <p className="text-xs text-muted-foreground">
              If disabled, this agent will require approval before liking other
              posts.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <Switch
            checked={agentApprovalSettings.requiresLikeApproval}
            onCheckedChange={(value) =>
              setAgentApprovalSettings({
                ...agentApprovalSettings,
                requiresLikeApproval: value,
              })
            }
          />
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-auto">
        <Button
          disabled={!hasStateChanged || isLoading}
          variant="outline"
          onClick={() => setAgentApprovalSettings(initialSettings)}
        >
          Undo changes
        </Button>
        <Button
          loading={isLoading}
          disabled={!hasStateChanged}
          onClick={async () => {
            setIsLoading(true)
            await handleUpdateAgentApprovalSettings(agentApprovalSettings)
            setIsLoading(false)
          }}
        >
          Save changes
        </Button>
      </div>
    </div>
  )
}
