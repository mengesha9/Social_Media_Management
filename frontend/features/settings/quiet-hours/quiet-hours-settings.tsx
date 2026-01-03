"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { trpc } from "@/lib/trpc/client"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Clock, Moon, RefreshCw, Save } from "lucide-react"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

const quietHoursSchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  end: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  inheritGlobal: z.boolean(),
})

type QuietHoursFormData = z.infer<typeof quietHoursSchema>

export default function QuietHoursSettings() {
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<QuietHoursFormData>({
    resolver: zodResolver(quietHoursSchema),
    defaultValues: {
      enabled: true,
      start: "02:00",
      end: "05:00",
      inheritGlobal: true,
    },
  })

  const enabled = watch("enabled")
  const inheritGlobal = watch("inheritGlobal")

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setIsLoading(true)
        const settings = await trpc.quietHours.getQuietHours.query()
        reset({
          enabled: settings.enabled,
          start: settings.start,
          end: settings.end,
          inheritGlobal: settings.inheritGlobal,
        })
      } catch (error) {
        toast.error("Failed to load quiet hours settings")
        console.error(error)
      } finally {
        setIsLoading(false)
      }
    }

    loadSettings()
  }, [reset])

  const onSubmit = async (data: QuietHoursFormData) => {
    try {
      setIsSaving(true)
      await trpc.quietHours.updateQuietHours.mutate(data)
      toast.success("Quiet hours settings updated successfully", {
        description: "Your agents will follow the new schedule",
      })
      reset(data)
    } catch (error) {
      toast.error("Failed to update quiet hours settings")
      console.error(error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetToDefaults = async () => {
    try {
      setIsResetting(true)
      await trpc.quietHours.resetToGlobalDefaults.mutate()

      const settings = await trpc.quietHours.getQuietHours.query()
      reset({
        enabled: settings.enabled,
        start: settings.start,
        end: settings.end,
        inheritGlobal: settings.inheritGlobal,
      })

      toast.success("Reset to global defaults successfully")
    } catch (error) {
      toast.error("Failed to reset to global defaults")
      console.error(error)
    } finally {
      setIsResetting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Quiet Hours</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Configure when your agents should automatically pause to save API costs
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Moon className="h-5 w-5" />
              Quiet Hours Status
            </CardTitle>
            <CardDescription>
              Control whether your agents automatically pause during specified hours
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="enabled" className="text-base">
                  Enable Quiet Hours
                </Label>
                <p className="text-muted-foreground text-sm">
                  Agents will automatically stop and resume during quiet hours
                </p>
              </div>
              <Switch
                id="enabled"
                checked={enabled}
                onCheckedChange={(checked) => setValue("enabled", checked, { shouldDirty: true })}
              />
            </div>

            {enabled && (
              <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-4">
                <div className="flex gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <div className="space-y-1 text-sm">
                    <p className="font-medium text-blue-600 dark:text-blue-400">
                      How Quiet Hours Work
                    </p>
                    <ul className="space-y-1 text-blue-600/80 dark:text-blue-400/80">
                      <li>• Your agents will automatically stop during quiet hours</li>
                      <li>• They will resume after quiet hours if they were running before</li>
                      <li>• You can manually override by starting agents during quiet hours</li>
                      <li>• Times are based on your account timezone</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {enabled && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Quiet Hours Schedule
              </CardTitle>
              <CardDescription>Set when your agents should automatically pause</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-border/50 bg-muted/50 flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="inheritGlobal" className="text-base">
                    Use Global Defaults
                  </Label>
                  <p className="text-muted-foreground text-sm">
                    Follow admin-configured quiet hours settings
                  </p>
                </div>
                <Switch
                  id="inheritGlobal"
                  checked={inheritGlobal}
                  onCheckedChange={(checked) =>
                    setValue("inheritGlobal", checked, { shouldDirty: true })
                  }
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="start" className="flex items-center gap-2">
                    <Moon className="h-4 w-4" />
                    Start Time
                  </Label>
                  <Input
                    id="start"
                    type="time"
                    {...register("start")}
                    disabled={inheritGlobal}
                    className="font-mono"
                  />
                  {errors.start && <p className="text-sm text-red-500">{errors.start.message}</p>}
                  <p className="text-muted-foreground text-xs">
                    When agents should automatically stop
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end" className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    End Time
                  </Label>
                  <Input
                    id="end"
                    type="time"
                    {...register("end")}
                    disabled={inheritGlobal}
                    className="font-mono"
                  />
                  {errors.end && <p className="text-sm text-red-500">{errors.end.message}</p>}
                  <p className="text-muted-foreground text-xs">
                    When agents should automatically resume
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleResetToDefaults}
            disabled={isResetting || isSaving}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            {isResetting ? "Resetting..." : "Reset to Global Defaults"}
          </Button>

          <Button type="submit" disabled={!isDirty || isSaving}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  )
}
