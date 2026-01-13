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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getProxyLocations, ProxyLocation } from "@/fetches/proxy/getProxyLocations"
import { Globe, Loader2, MapPin } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

interface ProxyLocationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (location: ProxyLocation | null) => void
  defaultLocation?: ProxyLocation | null
  agentName?: string
}

export function ProxyLocationModal({
  open,
  onOpenChange,
  onConfirm,
  defaultLocation,
  agentName,
}: ProxyLocationModalProps) {
  const [locations, setLocations] = useState<ProxyLocation[]>([])
  const [selectedLocation, setSelectedLocation] = useState<ProxyLocation | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)
  const isLoadingRef = useRef(false)
  const defaultLocationRef = useRef(defaultLocation)

  useEffect(() => {
    defaultLocationRef.current = defaultLocation
  }, [defaultLocation])

  const loadLocations = useCallback(async () => {
    if (hasLoadedRef.current || isLoadingRef.current) {
      return
    }

    isLoadingRef.current = true
    setLoading(true)
    setError(null)
    hasLoadedRef.current = true

    try {
      const result = await getProxyLocations()
      if (result.error || !result.data) {
        setError(result.error || "Failed to load proxy locations")
        hasLoadedRef.current = false
        setLoading(false)
        return
      }

      setLocations(result.data)

      const currentDefaultLocation = defaultLocationRef.current
      let matchedLocation: ProxyLocation | null = null

      if (currentDefaultLocation) {
        matchedLocation =
          result.data.find(
            (loc) =>
              loc.country === currentDefaultLocation.country &&
              loc.state === currentDefaultLocation.state &&
              loc.city === currentDefaultLocation.city &&
              loc.zip === currentDefaultLocation.zip,
          ) || null

        if (
          !matchedLocation &&
          currentDefaultLocation.country &&
          currentDefaultLocation.state &&
          currentDefaultLocation.city
        ) {
          matchedLocation =
            result.data.find(
              (loc) =>
                loc.country === currentDefaultLocation.country &&
                loc.state === currentDefaultLocation.state &&
                loc.city === currentDefaultLocation.city,
            ) || null
        }

        if (!matchedLocation && currentDefaultLocation.country && currentDefaultLocation.city) {
          matchedLocation =
            result.data.find(
              (loc) =>
                loc.country === currentDefaultLocation.country &&
                loc.city === currentDefaultLocation.city,
            ) || null
        }

        if (!matchedLocation && currentDefaultLocation.country) {
          matchedLocation =
            result.data.find((loc) => loc.country === currentDefaultLocation.country) || null
        }
      }
      if (matchedLocation) {
        setSelectedLocation(matchedLocation)
      } else if (currentDefaultLocation) {
        setSelectedLocation(currentDefaultLocation)
      } else if (result.data.length > 0) {
        // Default to first US location if available, otherwise first location
        const usLocation = result.data.find((loc) => loc.country === "us")
        setSelectedLocation(usLocation || result.data[0])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load proxy locations")
      hasLoadedRef.current = false
    } finally {
      setLoading(false)
      isLoadingRef.current = false
    }
  }, [])

  useEffect(() => {
    if (open) {
      if (!hasLoadedRef.current) {
        loadLocations()
      } else if (locations.length > 0 && !selectedLocation) {
        const currentDefaultLocation = defaultLocationRef.current
        let matchedLocation: ProxyLocation | null = null

        if (currentDefaultLocation) {
          matchedLocation =
            locations.find(
              (loc) =>
                loc.country === currentDefaultLocation.country &&
                loc.state === currentDefaultLocation.state &&
                loc.city === currentDefaultLocation.city &&
                loc.zip === currentDefaultLocation.zip,
            ) || null

          if (
            !matchedLocation &&
            currentDefaultLocation.country &&
            currentDefaultLocation.state &&
            currentDefaultLocation.city
          ) {
            matchedLocation =
              locations.find(
                (loc) =>
                  loc.country === currentDefaultLocation.country &&
                  loc.state === currentDefaultLocation.state &&
                  loc.city === currentDefaultLocation.city,
              ) || null
          }

          if (!matchedLocation && currentDefaultLocation.country && currentDefaultLocation.city) {
            matchedLocation =
              locations.find(
                (loc) =>
                  loc.country === currentDefaultLocation.country &&
                  loc.city === currentDefaultLocation.city,
              ) || null
          }

          if (!matchedLocation && currentDefaultLocation.country) {
            matchedLocation =
              locations.find((loc) => loc.country === currentDefaultLocation.country) || null
          }
        }

        if (matchedLocation) {
          setSelectedLocation(matchedLocation)
        } else {
          const usLocation = locations.find((loc) => loc.country === "us")
          setSelectedLocation(usLocation || locations[0])
        }
      }
    } else {
      setSelectedLocation(null)
      setError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleConfirm = () => {
    onConfirm(selectedLocation)
    onOpenChange(false)
  }

  const handleCancel = () => {
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
              <Globe className="text-primary h-5 w-5" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-lg">Select Proxy Location</DialogTitle>
              <DialogDescription className="mt-1.5">
                Choose where your agent's actions will originate from. This helps ensure your agent
                appears to be operating from a specific geographic location.
              </DialogDescription>
            </div>
          </div>
          {agentName && (
            <div className="bg-muted/50 mt-3 rounded-md px-3 py-2">
              <p className="text-muted-foreground text-sm font-medium">
                Agent: <span className="text-foreground">{agentName}</span>
              </p>
            </div>
          )}
        </DialogHeader>

        <div className="py-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="text-primary h-8 w-8 animate-spin" />
              <span className="text-muted-foreground mt-3 text-sm">Loading locations...</span>
            </div>
          ) : error ? (
            <div className="border-destructive/50 bg-destructive/10 rounded-lg border p-4">
              <p className="text-destructive text-sm font-medium">Error</p>
              <p className="text-destructive/80 mt-1 text-sm">{error}</p>
            </div>
          ) : (
            <div className="space-y-4">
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
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={loading || !selectedLocation}
            className="min-w-[120px]"
          >
            Start Agent
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
