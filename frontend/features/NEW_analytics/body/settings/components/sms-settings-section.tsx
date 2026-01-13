"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { trpc } from "@/lib/trpc/react"
import { Loader2, MessageSquare } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { PhoneNumberManager } from "./phone-number-manager"

interface SMSSettingsSectionProps {
  agentId: string
  agentClient: "twitter" | "linkedin" | "reddit"
}

export function SMSSettingsSection({ agentId, agentClient }: SMSSettingsSectionProps) {
  const { data: settings, isLoading } = trpc.sms.getSettings.useQuery({ agentId })
  const updateSettings = trpc.sms.updateSettings.useMutation()

  const [enabled, setEnabled] = useState(false)
  const [phoneNumbers, setPhoneNumbers] = useState<string[]>([])

  const [notifyPost, setNotifyPost] = useState(true)
  const [notifyReply, setNotifyReply] = useState(true)
  const [notifyQuote, setNotifyQuote] = useState(true)
  const [notifyRepost, setNotifyRepost] = useState(false)
  const [notifyLike, setNotifyLike] = useState(false)
  const [notifyDm, setNotifyDm] = useState(true)

  const [notifyLinkedinPost, setNotifyLinkedinPost] = useState(true)
  const [notifyLinkedinReply, setNotifyLinkedinReply] = useState(true)
  const [notifyLinkedinLike, setNotifyLinkedinLike] = useState(false)
  const [notifyLinkedinRepost, setNotifyLinkedinRepost] = useState(false)

  const [notifyRedditPost, setNotifyRedditPost] = useState(true)
  const [notifyRedditComment, setNotifyRedditComment] = useState(true)
  const [notifyRedditUpvote, setNotifyRedditUpvote] = useState(false)
  const [notifyRedditDownvote, setNotifyRedditDownvote] = useState(false)

  useEffect(() => {
    if (settings) {
      setEnabled(settings.enabled)
      setPhoneNumbers(settings.phoneNumbers)

      setNotifyPost(settings.notifyPost ?? true)
      setNotifyReply(settings.notifyReply ?? true)
      setNotifyQuote(settings.notifyQuote ?? true)
      setNotifyRepost(settings.notifyRepost ?? false)
      setNotifyLike(settings.notifyLike ?? false)
      setNotifyDm(settings.notifyDm ?? true)

      setNotifyLinkedinPost(settings.notifyLinkedinPost ?? true)
      setNotifyLinkedinReply(settings.notifyLinkedinReply ?? true)
      setNotifyLinkedinLike(settings.notifyLinkedinLike ?? false)
      setNotifyLinkedinRepost(settings.notifyLinkedinRepost ?? false)

      setNotifyRedditPost(settings.notifyRedditPost ?? true)
      setNotifyRedditComment(settings.notifyRedditComment ?? true)
      setNotifyRedditUpvote(settings.notifyRedditUpvote ?? false)
      setNotifyRedditDownvote(settings.notifyRedditDownvote ?? false)
    }
  }, [settings])

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync({
        agentId,
        enabled,
        phoneNumbers,
        notifyPost,
        notifyReply,
        notifyQuote,
        notifyRepost,
        notifyLike,
        notifyDm,
        notifyLinkedinPost,
        notifyLinkedinReply,
        notifyLinkedinLike,
        notifyLinkedinRepost,
        notifyRedditPost,
        notifyRedditComment,
        notifyRedditUpvote,
        notifyRedditDownvote,
      })

      toast.success("SMS settings saved")
    } catch (error) {
      toast.error("Failed to save SMS settings")
      console.error(error)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          <CardTitle>SMS Notifications</CardTitle>
        </div>
        <CardDescription>
          Get SMS notifications for actions requiring approval. Reply to approve, reject, or
          regenerate.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="sms-enabled">Enable SMS Notifications</Label>
            <p className="text-muted-foreground text-sm">
              Receive text messages when new actions need approval
            </p>
          </div>
          <Switch id="sms-enabled" checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {enabled && (
          <>
            <Separator />

            <div className="space-y-2">
              <Label>Phone Numbers</Label>
              <PhoneNumberManager
                phoneNumbers={phoneNumbers}
                onChange={setPhoneNumbers}
                maxNumbers={5}
              />
            </div>

            <Separator />

            <div className="space-y-4">
              <Label>Action Types to Notify</Label>
              <p className="text-muted-foreground text-sm">
                Choose which action types trigger SMS notifications (only for approval mode)
              </p>

              {agentClient === "twitter" && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Twitter</p>
                  <div className="grid gap-3">
                    <SwitchRow label="Posts" checked={notifyPost} onCheckedChange={setNotifyPost} />
                    <SwitchRow
                      label="Replies"
                      checked={notifyReply}
                      onCheckedChange={setNotifyReply}
                    />
                    <SwitchRow
                      label="Quotes"
                      checked={notifyQuote}
                      onCheckedChange={setNotifyQuote}
                    />
                    <SwitchRow
                      label="Reposts"
                      checked={notifyRepost}
                      onCheckedChange={setNotifyRepost}
                    />
                    <SwitchRow label="Likes" checked={notifyLike} onCheckedChange={setNotifyLike} />
                    <SwitchRow label="DMs" checked={notifyDm} onCheckedChange={setNotifyDm} />
                  </div>
                </div>
              )}

              {agentClient === "linkedin" && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">LinkedIn</p>
                  <div className="grid gap-3">
                    <SwitchRow
                      label="Posts"
                      checked={notifyLinkedinPost}
                      onCheckedChange={setNotifyLinkedinPost}
                    />
                    <SwitchRow
                      label="Replies"
                      checked={notifyLinkedinReply}
                      onCheckedChange={setNotifyLinkedinReply}
                    />
                    <SwitchRow
                      label="Reactions"
                      checked={notifyLinkedinLike}
                      onCheckedChange={setNotifyLinkedinLike}
                    />
                    <SwitchRow
                      label="Reposts"
                      checked={notifyLinkedinRepost}
                      onCheckedChange={setNotifyLinkedinRepost}
                    />
                  </div>
                </div>
              )}

              {agentClient === "reddit" && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Reddit</p>
                  <div className="grid gap-3">
                    <SwitchRow
                      label="Posts"
                      checked={notifyRedditPost}
                      onCheckedChange={setNotifyRedditPost}
                    />
                    <SwitchRow
                      label="Comments"
                      checked={notifyRedditComment}
                      onCheckedChange={setNotifyRedditComment}
                    />
                    <SwitchRow
                      label="Upvotes"
                      checked={notifyRedditUpvote}
                      onCheckedChange={setNotifyRedditUpvote}
                    />
                    <SwitchRow
                      label="Downvotes"
                      checked={notifyRedditDownvote}
                      onCheckedChange={setNotifyRedditDownvote}
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <Separator />

        <div className="flex justify-end gap-2">
          <Button onClick={handleSave} disabled={updateSettings.isPending}>
            {updateSettings.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save SMS Settings
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function SwitchRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <Label className="font-normal">{label}</Label>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}
