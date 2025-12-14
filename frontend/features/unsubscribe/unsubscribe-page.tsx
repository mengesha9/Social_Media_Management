"use client"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "@/utils/toast"
import { AlertCircle, Bell, CheckCircle, Mail, Megaphone, TrendingUp, Zap } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

interface EmailPreferences {
  retention: boolean
  marketing: boolean
  weekly_digest: boolean
  product_updates: boolean
  first_action: boolean
}

export default function UnsubscribePage() {
  const searchParams = useSearchParams()
  const userId = searchParams?.get("userId")
  const email = searchParams?.get("email")
  const [loading, setLoading] = useState(false)
  const [preferences, setPreferences] = useState<EmailPreferences>({
    retention: false,
    marketing: false,
    weekly_digest: false,
    product_updates: false,
    first_action: false,
  })
  const [unsubscribeSuccess, setUnsubscribeSuccess] = useState(false)

  useEffect(() => {
    if (!userId || !email) {
      toast({
        title: "Invalid Link",
        description: "This unsubscribe link is invalid or expired.",
        variant: "destructive",
      })
    }
  }, [userId, email])

  const handleUnsubscribeAll = async () => {
    if (!userId || !email) return

    setLoading(true)
    try {
      const response = await fetch("/api/user/unsubscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          email,
          preferences: {
            retention: false,
            marketing: false,
            weekly_digest: false,
            product_updates: false,
            first_action: false,
          },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to unsubscribe")
      }

      setUnsubscribeSuccess(true)
      toast({
        title: "Successfully Unsubscribed",
        description: "You've been unsubscribed from all emails.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to unsubscribe. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleUpdatePreferences = async () => {
    if (!userId || !email) return

    setLoading(true)
    try {
      const response = await fetch("/api/user/unsubscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          email,
          preferences,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update preferences")
      }

      setUnsubscribeSuccess(true)
      toast({
        title: "Preferences Updated",
        description: "Your email preferences have been updated.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update preferences. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  if (!userId || !email) {
    return (
      <div className="w-full max-w-md px-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8">
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="rounded-full bg-red-500/10 p-3">
              <AlertCircle className="h-8 w-8 text-red-500" />
            </div>
            <h1 className="text-xl font-semibold text-white">Invalid Link</h1>
            <p className="text-zinc-400">
              This unsubscribe link is invalid or has expired. Please use the link from your email
              or contact support.
            </p>
            <Link href="/" className="w-full">
              <Button
                variant="outline"
                className="w-full border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700"
              >
                Go to Homepage
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (unsubscribeSuccess) {
    return (
      <div className="w-full max-w-md px-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8">
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="rounded-full bg-green-500/10 p-3">
              <CheckCircle className="h-12 w-12 text-green-500" />
            </div>
            <h1 className="text-2xl font-bold text-white">You're All Set!</h1>
            <p className="text-zinc-400">Your email preferences have been updated successfully.</p>
            <Link href="/" className="w-full">
              <Button className="w-full border-0 bg-violet-600 text-white hover:bg-violet-700">
                Go to Homepage
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const emailOptions = [
    {
      id: "retention",
      icon: <Bell className="h-4 w-4" />,
      title: "Retention Emails",
      description: "Tips and reminders to help you get the most out of Squib",
    },
    {
      id: "marketing",
      icon: <Megaphone className="h-4 w-4" />,
      title: "Marketing & Promotions",
      description: "New features, special offers, and product announcements",
    },
    {
      id: "weekly_digest",
      icon: <TrendingUp className="h-4 w-4" />,
      title: "Weekly Digest",
      description: "Weekly summary of your AI agents' performance",
    },
    {
      id: "product_updates",
      icon: <Zap className="h-4 w-4" />,
      title: "Product Updates",
      description: "Important updates about changes to Squib",
    },
    {
      id: "first_action",
      icon: <Mail className="h-4 w-4" />,
      title: "Activity Notifications",
      description: "Notifications about your agents' first actions and milestones",
    },
  ]

  return (
    <div className="w-full max-w-xl px-4">
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        {/* Header */}
        <div className="border-b border-zinc-800 p-8 pb-6 text-center">
          <Link href="/" className="mb-6 inline-block">
            <img
              src="/branding/internal/logo-desktop.svg"
              alt="Squib Logo"
              className="h-10 w-auto dark:brightness-110 dark:invert"
            />
          </Link>
          <h1 className="mb-2 text-2xl font-bold text-white">Email Preferences</h1>
          <p className="text-zinc-400">Choose which emails you'd like to receive from Squib</p>
        </div>

        {/* Email Options */}
        <div className="space-y-1 p-8">
          {emailOptions.map((option) => (
            <div
              key={option.id}
              className="flex items-start space-x-3 rounded-lg p-4 transition-colors hover:bg-zinc-800/50"
            >
              <Checkbox
                id={option.id}
                checked={preferences[option.id as keyof EmailPreferences]}
                onCheckedChange={(checked) =>
                  setPreferences({ ...preferences, [option.id]: checked as boolean })
                }
                className="mt-0.5 border-zinc-600 data-[state=checked]:border-violet-600 data-[state=checked]:bg-violet-600"
              />
              <div className="flex-1">
                <label
                  htmlFor={option.id}
                  className="mb-1 flex cursor-pointer items-center gap-2 text-sm font-medium text-white"
                >
                  <span className="text-zinc-400">{option.icon}</span>
                  {option.title}
                </label>
                <p className="text-xs text-zinc-500">{option.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="space-y-3 border-t border-zinc-800 p-8 pt-6">
          <Button
            onClick={handleUpdatePreferences}
            disabled={loading}
            className="w-full border-0 bg-violet-600 text-white hover:bg-violet-700"
          >
            {loading ? "Updating..." : "Update Preferences"}
          </Button>

          <Button
            onClick={handleUnsubscribeAll}
            disabled={loading}
            variant="outline"
            className="w-full border-zinc-700 bg-transparent text-red-400 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
          >
            {loading ? "Processing..." : "Unsubscribe from All"}
          </Button>
        </div>

        {/* Footer */}
        <div className="px-8 pb-8">
          <p className="text-center text-xs text-zinc-500">
            You can always update these preferences in your{" "}
            <Link
              href="/dashboard/settings/account"
              className="text-violet-400 hover:text-violet-300 hover:underline"
            >
              account settings
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
