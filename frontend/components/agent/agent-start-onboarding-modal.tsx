"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { getProxyLocations, ProxyLocation } from "@/fetches/proxy/getProxyLocations"
import { trpc } from "@/lib/trpc/react"
import { uploadUserMediaFiles } from "@/lib/upload-user-media-utils"
import { addMediaLibraryToAgent } from "@/mutations/agent/create/addMediaLibraryToAgent"
import {
  Check,
  ChevronDown,
  Globe,
  ImageIcon,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  X,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { FileRejection, useDropzone } from "react-dropzone"
import { toast } from "sonner"

interface AgentStartOnboardingModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComplete: (proxyLocation: ProxyLocation | null) => void
  agentId: string
  agentName: string
  agentClient: "twitter" | "linkedin" | "reddit"
}

type Step = "sms" | "media" | "proxy"

const MAX_MEDIA_SIZE = 5 * 1024 * 1024
const MAX_MEDIA_COUNT = 10
const ACCEPTED_MEDIA_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
}

export function AgentStartOnboardingModal({
  open,
  onOpenChange,
  onComplete,
  agentId,
  agentName,
  agentClient,
}: AgentStartOnboardingModalProps) {
  const [currentStep, setCurrentStep] = useState<Step>("sms")
  const [loading, setLoading] = useState(false)

  const { data: userPhoneNumbers = [] } = trpc.sms.getUserPhoneNumbers.useQuery(undefined, {
    enabled: open && currentStep === "sms",
  })
  const updateSmsSettings = trpc.sms.updateSettings.useMutation()
  const [smsEnabled, setSmsEnabled] = useState(false)
  const [selectedPhoneNumbers, setSelectedPhoneNumbers] = useState<string[]>([])
  const [newPhoneNumber, setNewPhoneNumber] = useState("")
  const [showPhoneDropdown, setShowPhoneDropdown] = useState(false)
  const phoneInputRef = useRef<HTMLDivElement>(null)

  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)

  const [locations, setLocations] = useState<ProxyLocation[]>([])
  const [selectedLocation, setSelectedLocation] = useState<ProxyLocation | null>(null)
  const [proxyLoading, setProxyLoading] = useState(false)
  const [proxyError, setProxyError] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)

  useEffect(() => {
    if (open) {
      setCurrentStep("sms")
      setSmsEnabled(false)
      setSelectedPhoneNumbers([])
      setNewPhoneNumber("")
      setUploadFiles([])
      setSelectedLocation(null)
      setShowPhoneDropdown(false)
      hasLoadedRef.current = false
    }
  }, [open])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (phoneInputRef.current && !phoneInputRef.current.contains(event.target as Node)) {
        setShowPhoneDropdown(false)
      }
    }

    if (showPhoneDropdown) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [showPhoneDropdown])

  useEffect(() => {
    if (open && currentStep === "proxy" && !hasLoadedRef.current) {
      loadProxyLocations()
    }
  }, [open, currentStep])

  const loadProxyLocations = useCallback(async () => {
    if (hasLoadedRef.current) return

    hasLoadedRef.current = true
    setProxyLoading(true)
    setProxyError(null)

    try {
      const result = await getProxyLocations()
      if (result.error || !result.data) {
        setProxyError(result.error || "Failed to load proxy locations")
        hasLoadedRef.current = false
        return
      }

      setLocations(result.data)
      if (result.data.length > 0) {
        const usLocation = result.data.find((loc) => loc.country === "us")
        setSelectedLocation(usLocation || result.data[0])
      }
    } catch (err) {
      setProxyError(err instanceof Error ? err.message : "Failed to load proxy locations")
      hasLoadedRef.current = false
    } finally {
      setProxyLoading(false)
    }
  }, [])

  const handleSmsStepNext = async () => {
    if (smsEnabled && selectedPhoneNumbers.length === 0) {
      toast.error("Please add at least one phone number to enable SMS notifications")
      return
    }

    setLoading(true)
    try {
      if (smsEnabled) {
        await updateSmsSettings.mutateAsync({
          agentId,
          enabled: true,
          phoneNumbers: selectedPhoneNumbers,
          notifyPost: true,
          notifyReply: true,
          notifyQuote: true,
          notifyRepost: false,
          notifyLike: false,
          notifyDm: true,
          notifyLinkedinPost: true,
          notifyLinkedinReply: true,
          notifyLinkedinLike: false,
          notifyLinkedinRepost: false,
          notifyRedditPost: true,
          notifyRedditComment: true,
          notifyRedditUpvote: false,
          notifyRedditDownvote: false,
        })
      } else {
        await updateSmsSettings.mutateAsync({
          agentId,
          enabled: false,
          phoneNumbers: [],
        })
      }
      setCurrentStep("media")
    } catch (error) {
      toast.error("Failed to save SMS settings")
    } finally {
      setLoading(false)
    }
  }

  const handleMediaStepNext = async () => {
    if (uploadFiles.length > 0) {
      setIsUploading(true)
      try {
        const { data: uploadedData, error: uploadError } = await uploadUserMediaFiles(uploadFiles)

        if (uploadError || !uploadedData) {
          toast.error(uploadError || "Failed to upload media")
          setIsUploading(false)
          return
        }

        const mediaItems = uploadedData.map((item) => ({
          name: item.name,
          path: item.path,
          size: item.size,
        }))

        const { data: addData, error: addError } = await addMediaLibraryToAgent(mediaItems, agentId)

        if (addError || !addData) {
          toast.error(addError || "Failed to add media to agent")
          setIsUploading(false)
          return
        }

        toast.success(`${uploadedData.length} file(s) added to agent media library`)
      } catch (error) {
        toast.error("Failed to upload media")
      } finally {
        setIsUploading(false)
      }
    }
    setCurrentStep("proxy")
  }

  const handleProxyStepComplete = () => {
    if (!selectedLocation) {
      toast.error("Please select a proxy location")
      return
    }
    onComplete(selectedLocation)
  }

  const handleSkipSms = () => {
    setSmsEnabled(false)
    setSelectedPhoneNumbers([])
    handleSmsStepNext()
  }

  const handleSkipMedia = () => {
    setCurrentStep("proxy")
  }

  const addPhoneNumber = (number?: string) => {
    const phoneToAdd = number || newPhoneNumber.trim()

    if (!phoneToAdd) {
      toast.error("Please enter a phone number")
      return
    }

    if (!phoneToAdd.startsWith("+")) {
      toast.error("Phone number must start with + (international format)")
      return
    }

    const normalized = phoneToAdd.replace(/[^\d+]/g, "")

    if (!/^\+[1-9]\d{1,14}$/.test(normalized)) {
      toast.error("Invalid phone number format. Use international format (e.g., +1 (555) 123-4567)")
      return
    }

    if (selectedPhoneNumbers.includes(phoneToAdd)) {
      toast.error("This number is already added")
      return
    }

    if (selectedPhoneNumbers.length >= 5) {
      toast.error("Maximum 5 phone numbers allowed")
      return
    }

    setSelectedPhoneNumbers([...selectedPhoneNumbers, phoneToAdd])
    setNewPhoneNumber("")
    setShowPhoneDropdown(false)
    toast.success("Phone number added")
  }

  const handleSelectPhoneNumber = (number: string) => {
    addPhoneNumber(number)
  }

  const filteredPhoneNumbers = userPhoneNumbers.filter((num) =>
    num.toLowerCase().includes(newPhoneNumber.toLowerCase()),
  )

  const removePhoneNumber = (number: string) => {
    setSelectedPhoneNumbers(selectedPhoneNumbers.filter((n) => n !== number))
  }

  const onDrop = useCallback(
    (acceptedFiles: File[], rejections: FileRejection[]) => {
      if (rejections.length > 0) {
        const rejection = rejections[0]
        if (rejection.errors[0]?.code === "file-too-large") {
          toast.error(
            `${rejection.file.name} is too large (max ${(MAX_MEDIA_SIZE / 1024 / 1024).toFixed(0)}MB)`,
          )
        } else if (rejection.errors[0]?.code === "file-invalid-type") {
          toast.error(`${rejection.file.name} is not a supported image format`)
        } else {
          toast.error(`Failed to add ${rejection.file.name}`)
        }
        return
      }

      const combinedFiles = [...uploadFiles, ...acceptedFiles]

      if (combinedFiles.length > MAX_MEDIA_COUNT) {
        toast.error(`You can only add up to ${MAX_MEDIA_COUNT} files at once`)
        return
      }

      setUploadFiles(combinedFiles)
    },
    [uploadFiles],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_MEDIA_TYPES,
    maxSize: MAX_MEDIA_SIZE,
    multiple: true,
  })

  const removeUploadFile = (index: number) => {
    setUploadFiles(uploadFiles.filter((_: File, i: number) => i !== index))
  }

  const getStepTitle = () => {
    switch (currentStep) {
      case "sms":
        return "SMS Notifications"
      case "media":
        return "Add Media to Agent"
      case "proxy":
        return "Select Proxy Location"
      default:
        return ""
    }
  }

  const getStepDescription = () => {
    switch (currentStep) {
      case "sms":
        return "Get SMS notifications when your agent needs approval for new actions"
      case "media":
        return "Add images to your agent's media library for use in future posts"
      case "proxy":
        return "Choose where your agent's actions will originate from"
      default:
        return ""
    }
  }

  const renderSmsStep = () => {
    const exampleMessage = `🤖 Squib - Action Approval

Agent: ${agentName}
Action: POST

This is an example of what your SMS notification will look like when your agent creates a new post that needs approval.

Reply with:
Y - Approve
N <reason> - Reject
R - Regenerate`

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="sms-enabled">Enable SMS Notifications</Label>
            <p className="text-muted-foreground text-sm">
              Receive text messages when new actions need approval
            </p>
          </div>
          <Switch id="sms-enabled" checked={smsEnabled} onCheckedChange={setSmsEnabled} />
        </div>

        {smsEnabled && (
          <>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <div className="relative" ref={phoneInputRef}>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="tel"
                      placeholder="+1 (555) 123-4567"
                      value={newPhoneNumber}
                      onChange={(e) => {
                        setNewPhoneNumber(e.target.value)
                        setShowPhoneDropdown(true)
                      }}
                      onFocus={() => {
                        if (userPhoneNumbers.length > 0) {
                          setShowPhoneDropdown(true)
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          addPhoneNumber()
                        } else if (e.key === "Escape") {
                          setShowPhoneDropdown(false)
                        }
                      }}
                      className="h-9 pr-8"
                    />
                    {userPhoneNumbers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPhoneDropdown(!showPhoneDropdown)}
                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${
                            showPhoneDropdown ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      addPhoneNumber()
                    }}
                    disabled={selectedPhoneNumbers.length >= 5 || !newPhoneNumber.trim()}
                    size="sm"
                    className="h-9"
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Add
                  </Button>
                </div>

                {showPhoneDropdown && userPhoneNumbers.length > 0 && (
                  <div className="border-border bg-background absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border shadow-lg">
                    {filteredPhoneNumbers.length > 0 ? (
                      <div className="p-1">
                        {filteredPhoneNumbers.map((number) => (
                          <div
                            key={number}
                            className="hover:bg-muted/50 flex cursor-pointer items-center justify-between rounded-sm px-2 py-1.5 text-sm transition-colors"
                            onClick={() => handleSelectPhoneNumber(number)}
                          >
                            <span className="font-mono">{number}</span>
                            {selectedPhoneNumbers.includes(number) && (
                              <Check className="text-primary h-4 w-4" />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-muted-foreground p-2 text-sm">
                        No matching phone numbers
                      </div>
                    )}
                  </div>
                )}
              </div>
              {userPhoneNumbers.length > 0 && (
                <p className="text-muted-foreground text-xs">
                  Click the dropdown arrow or start typing to see previously used numbers
                </p>
              )}
            </div>

            {selectedPhoneNumbers.length > 0 && (
              <div className="space-y-2">
                <Label>Selected Phone Numbers</Label>
                <div className="space-y-2">
                  {selectedPhoneNumbers.map((number) => (
                    <div
                      key={number}
                      className="bg-muted flex items-center justify-between rounded-md p-2"
                    >
                      <span className="font-mono text-sm">{number}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removePhoneNumber(number)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-border bg-muted/30 rounded-lg border p-4">
              <Label className="mb-2 block">Example SMS Message</Label>
              <pre className="text-muted-foreground font-mono text-xs whitespace-pre-wrap">
                {exampleMessage}
              </pre>
            </div>
          </>
        )}
      </div>
    )
  }

  const renderMediaStep = () => {
    return (
      <div className="space-y-4">
        <div
          {...getRootProps()}
          className={`border-border flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors ${
            isDragActive ? "border-primary bg-primary/5" : "hover:bg-muted/50"
          }`}
        >
          <input {...getInputProps()} />
          <ImageIcon className="text-muted-foreground mb-4 h-12 w-12" />
          <p className="text-muted-foreground mb-2 text-sm font-medium">
            {isDragActive ? "Drop files here" : "Drag & drop images here, or click to select"}
          </p>
          <p className="text-muted-foreground text-xs">
            PNG, JPEG, WebP (max {MAX_MEDIA_COUNT} files, {MAX_MEDIA_SIZE / 1024 / 1024}MB each)
          </p>
        </div>

        {uploadFiles.length > 0 && (
          <div className="space-y-2">
            <Label>
              Selected Files ({uploadFiles.length}/{MAX_MEDIA_COUNT})
            </Label>
            <div className="space-y-2">
              {uploadFiles.map((file, index) => (
                <div
                  key={index}
                  className="bg-muted flex items-center justify-between rounded-md p-2"
                >
                  <span className="text-sm">{file.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeUploadFile(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderProxyStep = () => {
    return (
      <div className="space-y-4">
        {proxyLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="text-primary h-8 w-8 animate-spin" />
            <span className="text-muted-foreground mt-3 text-sm">Loading locations...</span>
          </div>
        ) : proxyError ? (
          <div className="border-destructive/50 bg-destructive/10 rounded-lg border p-4">
            <p className="text-destructive text-sm font-medium">Error</p>
            <p className="text-destructive/80 mt-1 text-sm">{proxyError}</p>
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              <label htmlFor="proxy-location" className="text-sm font-semibold">
                Proxy Location
              </label>
              <Select
                value={selectedLocation?.label || ""}
                onValueChange={(value) => {
                  const location = locations.find((loc) => loc.label === value)
                  setSelectedLocation(location || null)
                }}
              >
                <SelectTrigger id="proxy-location" className="h-11">
                  <SelectValue placeholder="Select a location" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {locations.map((location) => (
                    <SelectItem key={location.label} value={location.label}>
                      <div className="flex items-center gap-2">
                        <MapPin className="text-muted-foreground h-4 w-4" />
                        <span>{location.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-muted-foreground text-xs">
                {locations.length} locations available worldwide
              </p>
            </div>

            {selectedLocation && (
              <div className="border-border from-primary/5 to-primary/10 rounded-lg border bg-gradient-to-br p-4">
                <div className="flex items-start gap-3">
                  <div className="bg-primary/20 flex h-8 w-8 items-center justify-center rounded-full">
                    <MapPin className="text-primary h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                      Selected Location
                    </p>
                    <p className="mt-1 text-base font-semibold">{selectedLocation.label}</p>
                    {selectedLocation.country && (
                      <p className="text-muted-foreground mt-1 text-xs">
                        Your agent will appear to operate from this location
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  const getStepIcon = () => {
    switch (currentStep) {
      case "sms":
        return <MessageSquare className="text-primary h-5 w-5" />
      case "media":
        return <ImageIcon className="text-primary h-5 w-5" />
      case "proxy":
        return <Globe className="text-primary h-5 w-5" />
      default:
        return null
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
              {getStepIcon()}
            </div>
            <div className="flex-1">
              <DialogTitle className="text-lg">{getStepTitle()}</DialogTitle>
              <DialogDescription className="mt-1.5">{getStepDescription()}</DialogDescription>
            </div>
          </div>
          <div className="bg-muted/50 mt-3 rounded-md px-3 py-2">
            <p className="text-muted-foreground text-sm font-medium">
              Agent: <span className="text-foreground">{agentName}</span>
            </p>
          </div>
        </DialogHeader>

        <div className="py-4">
          {currentStep === "sms" && renderSmsStep()}
          {currentStep === "media" && renderMediaStep()}
          {currentStep === "proxy" && renderProxyStep()}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {currentStep === "sms" && (
            <>
              <Button variant="outline" onClick={handleSkipSms} disabled={loading}>
                Skip
              </Button>
              <Button
                onClick={handleSmsStepNext}
                disabled={loading || (smsEnabled && selectedPhoneNumbers.length === 0)}
                className="min-w-[120px]"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {smsEnabled ? "Enable" : "Continue"}
              </Button>
            </>
          )}
          {currentStep === "media" && (
            <>
              <Button variant="outline" onClick={handleSkipMedia} disabled={isUploading}>
                Skip
              </Button>
              <Button
                onClick={handleMediaStepNext}
                disabled={isUploading}
                className="min-w-[120px]"
              >
                {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {uploadFiles.length > 0 ? "Upload & Continue" : "Continue"}
              </Button>
            </>
          )}
          {currentStep === "proxy" && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={proxyLoading}>
                Cancel
              </Button>
              <Button
                onClick={handleProxyStepComplete}
                disabled={proxyLoading || !selectedLocation}
                className="min-w-[120px]"
              >
                Start Agent
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
