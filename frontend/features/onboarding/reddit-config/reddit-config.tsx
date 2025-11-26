"use client"

import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useState, useEffect } from "react"
import { toast } from "sonner"
import saveRedditConfig from "@/mutations/onboarding/saveRedditConfig"
import { Sparkles, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"

// UI form schema (raw input)
const formSchema = z.object({
  targetSubreddits: z.string(),
  engagementLevel: z.enum(["low", "medium", "high"]),
  avoidNSFW: z.boolean(),
})

// Payload schema (transformed for backend)
const payloadSchema = z.object({
  targetSubreddits: z.array(z.string()).min(1, "At least one subreddit"),
  engagementLevel: z.enum(["low", "medium", "high"]),
  avoidNSFW: z.boolean().default(true),
})

export default function RedditConfig({ agentId }: { agentId: string }) {
  const [saving, setSaving] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(true)

  // Use input type for form values; transform on submit
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema as any),
    defaultValues: {
      targetSubreddits: "technology, programming",
      engagementLevel: "medium",
      avoidNSFW: true,
    },
  })

  // Load personalized suggestions on mount
  useEffect(() => {
    const loadSuggestions = async () => {
      setLoadingSuggestions(true)
      try {
        const response = await fetch(`/api/agents/${agentId}/suggested-subreddits`)
        if (response.ok) {
          const data = await response.json()
          if (data.subreddits) {
            setSuggestions(data.subreddits)
          }
        }
      } catch (error) {
        console.error("Failed to load suggestions:", error)
      } finally {
        setLoadingSuggestions(false)
      }
    }
    loadSuggestions()
  }, [agentId])

  const addSubreddit = (subreddit: string) => {
    const current = form.getValues("targetSubreddits")
    const currentList = current
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)

    // Don't add if already exists
    if (currentList.includes(subreddit)) {
      toast.info(`r/${subreddit} is already in your list`)
      return
    }

    const newValue = currentList.length > 0 ? `${current.trim()}, ${subreddit}` : subreddit

    form.setValue("targetSubreddits", newValue)
    toast.success(`Added r/${subreddit}`)
  }

  const onSubmit = async (rawValues: z.infer<typeof formSchema>) => {
    const values = payloadSchema.parse({
      ...rawValues,
      targetSubreddits: rawValues.targetSubreddits
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    })
    setSaving(true)
    const { error } = await saveRedditConfig(agentId, values)
    setSaving(false)
    if (error) {
      toast.error(error)
    } else {
      toast.success("Reddit configuration saved")
    }
  }

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <div>
          <h3 className="text-base font-medium">Reddit Configuration</h3>
          <p className="text-muted-foreground text-sm">Choose subreddits and engagement level</p>
        </div>
        <Separator />
        <FormField
          control={form.control}
          name="targetSubreddits"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Target subreddits (comma-separated)</FormLabel>
              <FormControl>
                <Input
                  placeholder="AskReddit, technology, programming"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Personalized Suggestions */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="text-primary size-4" />
            <h4 className="text-sm font-medium">Suggested for You</h4>
          </div>
          <p className="text-muted-foreground text-xs">Based on your expertise and interests</p>

          {loadingSuggestions ? (
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-muted h-7 w-24 animate-pulse rounded-full" />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((subreddit) => (
                <Badge
                  key={subreddit}
                  variant="secondary"
                  className="hover:bg-primary hover:text-primary-foreground cursor-pointer transition-colors"
                  onClick={() => addSubreddit(subreddit)}
                >
                  <Plus className="mr-1 size-3" />
                  r/{subreddit}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <Separator />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="engagementLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Engagement level</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="avoidNSFW"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Avoid NSFW</FormLabel>
                <FormControl>
                  <div className="flex h-9 items-center">
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" loading={saving}>
          Save
        </Button>
      </form>
    </Form>
  )
}
