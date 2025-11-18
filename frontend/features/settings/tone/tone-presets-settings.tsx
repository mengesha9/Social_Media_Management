"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { PlusIcon, Trash2Icon, CheckIcon, Loader2, Sparkles } from "lucide-react"
import { getTonePresets, type TonePreset } from "@/fetches/agent/getTonePresets"
import { createTonePreset } from "@/mutations/agent/tone/createTonePreset"
import { activateTonePreset } from "@/mutations/agent/tone/activateTonePreset"
import { deactivateAllTonePresets } from "@/mutations/agent/tone/deactivateAllTonePresets"
import { deleteTonePreset } from "@/mutations/agent/tone/deleteTonePreset"
import { toast } from "@/utils/toast"

const MAX_PRESETS = 3

type ToneLabel = "professional" | "conversational" | "inspirational" | "educational" | "playful" | "philosophical" | "tactical"

const TONE_LABELS: { value: ToneLabel; label: string; description: string }[] = [
  { value: "professional", label: "Professional", description: "Corporate, concise, authoritative" },
  { value: "conversational", label: "Conversational", description: "Approachable, relatable, friendly" },
  { value: "inspirational", label: "Inspirational", description: "Motivational, storytelling, uplifting" },
  { value: "educational", label: "Educational", description: "Informative, structured, clear" },
  { value: "playful", label: "Playful", description: "Lighthearted, witty, humorous" },
  { value: "philosophical", label: "Philosophical", description: "Reflective, abstract, contemplative" },
  { value: "tactical", label: "Tactical", description: "Instructional, bullet-driven, actionable" },
]

export default function TonePresetsSettings({ agentId }: { agentId: string }) {
  const [presets, setPresets] = useState<TonePreset[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)

  useEffect(() => {
    loadPresets()
  }, [agentId])

  const loadPresets = async () => {
    setIsLoading(true)
    const { data, error } = await getTonePresets(agentId)
    if (error || !data) {
      toast({
        title: "Error",
        description: error || "Failed to load tone presets",
        variant: "destructive",
      })
    } else {
      setPresets(data)
    }
    setIsLoading(false)
  }

  const handleActivate = async (presetId: string) => {
    const { error } = await activateTonePreset(agentId, presetId)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Tone preset activated",
      })
      loadPresets()
    }
  }

  const handleDeactivate = async () => {
    const { error } = await deactivateAllTonePresets(agentId)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Tone preset deactivated - using default tone generation",
      })
      loadPresets()
    }
  }

  const handleDelete = async (presetId: string) => {
    const { error } = await deleteTonePreset(presetId)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Tone preset deleted",
      })
      loadPresets()
    }
  }

  const activePreset = presets.find((p) => p.isActive)
  const hasReachedLimit = presets.length >= MAX_PRESETS

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Tone Presets</h3>
          <p className="text-muted-foreground text-sm">
            Manage tone profiles for consistent content generation ({presets.length}/{MAX_PRESETS})
          </p>
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Dialog open={isCreateDialogOpen} onOpenChange={hasReachedLimit ? undefined : setIsCreateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="gap-2" disabled={hasReachedLimit}>
                      <PlusIcon className="h-4 w-4" />
                      Create Preset
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                    <CreatePresetForm
                      agentId={agentId}
                      onSuccess={() => {
                        setIsCreateDialogOpen(false)
                        loadPresets()
                      }}
                    />
                  </DialogContent>
                </Dialog>
              </div>
            </TooltipTrigger>
            {hasReachedLimit && (
              <TooltipContent>
                <p>Maximum of {MAX_PRESETS} presets reached. Delete a preset to create a new one.</p>
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : presets.length === 0 ? (
        <Card className="border-dashed">
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="text-lg font-semibold mb-2">No Tone Presets Yet</h4>
            <p className="text-muted-foreground text-sm mb-4 max-w-md">
              Create custom tone profiles to control how your agent generates content.
              Each preset defines tone distribution and platform-specific variations.
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2">
              <PlusIcon className="h-4 w-4" />
              Create Your First Preset
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4">
          {presets.map((preset) => (
            <Card key={preset.id} className="p-4">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold">{preset.name}</h4>
                    {preset.isActive && (
                      <Badge variant="default" className="gap-1">
                        <CheckIcon className="h-3 w-3" />
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    Primary: {TONE_LABELS.find(t => t.value === preset.primaryTone)?.label} • 
                    Secondary: {TONE_LABELS.find(t => t.value === preset.secondaryTone)?.label}
                  </p>
                </div>
                <div className="flex gap-2">
                  {preset.isActive ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDeactivate}
                    >
                      Deactivate
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleActivate(preset.id)}
                    >
                      Activate
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(preset.id)}
                    disabled={preset.isActive}
                  >
                    <Trash2Icon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium mb-2">Tone Distribution</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(preset.toneDistribution).map(([tone, weight]) => (
                      weight && weight > 0 ? (
                        <div key={tone} className="bg-muted rounded p-2">
                          <p className="text-xs text-muted-foreground capitalize mb-1">{tone}</p>
                          <p className="text-sm font-semibold">{weight}%</p>
                        </div>
                      ) : null
                    ))}
                  </div>
                </div>

                {preset.platformOverrides && Object.keys(preset.platformOverrides).length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Platform Overrides</p>
                    <div className="flex gap-2">
                      {Object.keys(preset.platformOverrides).map((platform) => (
                        <Badge key={platform} variant="outline" className="capitalize">
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function CreatePresetForm({ agentId, onSuccess }: { agentId: string; onSuccess: () => void }) {
  const [name, setName] = useState("")
  const [primaryTone, setPrimaryTone] = useState<ToneLabel>("professional")
  const [secondaryTone, setSecondaryTone] = useState<ToneLabel>("conversational")
  const [toneDistribution, setToneDistribution] = useState<Record<ToneLabel, number>>({
    professional: 30,
    conversational: 30,
    educational: 20,
    inspirational: 10,
    playful: 5,
    philosophical: 3,
    tactical: 2,
  })
  const [enablePlatformOverrides, setEnablePlatformOverrides] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const totalWeight = Object.values(toneDistribution).reduce((sum, val) => sum + val, 0)

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast({
        title: "Error",
        description: "Please enter a preset name",
        variant: "destructive",
      })
      return
    }

    if (Math.abs(totalWeight - 100) > 1) {
      toast({
        title: "Error",
        description: `Tone distribution must sum to 100% (currently ${totalWeight}%)`,
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    const { error } = await createTonePreset({
      agentId,
      name,
      primaryTone,
      secondaryTone,
      toneDistribution,
    })

    setIsSubmitting(false)

    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Tone preset created successfully",
      })
      onSuccess()
    }
  }

  const handleSliderChange = (tone: ToneLabel, value: number[]) => {
    setToneDistribution((prev) => {
      const newValue = value[0]
      const otherTonesTotal = Object.entries(prev).reduce((sum, [key, val]) => {
        return key === tone ? sum : sum + val
      }, 0)
      
      // Cap the new value so total doesn't exceed 100
      const maxAllowed = 100 - otherTonesTotal
      const cappedValue = Math.min(newValue, maxAllowed)
      
      return { ...prev, [tone]: cappedValue }
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Create Tone Preset</DialogTitle>
        <DialogDescription>
          Define a custom tone profile for content generation. Adjust the sliders to set the
          distribution of different tones.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-6 py-4">
        <div className="space-y-2">
          <Label htmlFor="preset-name">Preset Name</Label>
          <Input
            id="preset-name"
            placeholder="e.g., Professional Mix, Casual Vibe"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="primary-tone">Primary Tone</Label>
            <Select value={primaryTone} onValueChange={(v) => setPrimaryTone(v as ToneLabel)}>
              <SelectTrigger id="primary-tone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TONE_LABELS.map((tone) => (
                  <SelectItem key={tone.value} value={tone.value}>
                    {tone.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="secondary-tone">Secondary Tone</Label>
            <Select value={secondaryTone} onValueChange={(v) => setSecondaryTone(v as ToneLabel)}>
              <SelectTrigger id="secondary-tone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TONE_LABELS.map((tone) => (
                  <SelectItem key={tone.value} value={tone.value}>
                    {tone.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Tone Distribution</Label>
            <span className={`text-sm ${Math.abs(totalWeight - 100) > 1 ? 'text-destructive' : 'text-muted-foreground'}`}>
              Total: {totalWeight}%
            </span>
          </div>

          {TONE_LABELS.map((tone) => (
            <div key={tone.value} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm font-medium">{tone.label}</p>
                  <p className="text-xs text-muted-foreground">{tone.description}</p>
                </div>
                <span className="text-sm font-semibold w-12 text-right">
                  {toneDistribution[tone.value]}%
                </span>
              </div>
              <Slider
                value={[toneDistribution[tone.value]]}
                onValueChange={(value) => handleSliderChange(tone.value, value)}
                max={100}
                step={1}
                className="w-full"
              />
            </div>
          ))}
        </div>
      </div>

      <DialogFooter>
        <Button
          onClick={handleSubmit}
          disabled={isSubmitting || Math.abs(totalWeight - 100) > 1}
          className="gap-2"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create Preset
        </Button>
      </DialogFooter>
    </>
  )
}


