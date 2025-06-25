"use client"
import { Slider } from "@/components/ui/slider"
import React, { useState } from "react"

export default function BehaviorSliders() {
  const [sliderValues, setSliderValues] = useState({
    seriousness: [0],
    humor: [0],
    salesman: [0],
    engagement: [0],
  })

  return (
    <div className="col-span-2 grid h-full w-full grid-cols-2 gap-4 rounded-lg border p-4">
      <div className="flex flex-col gap-8">
        <p className="text-muted-foreground">Seriousness</p>
        <Slider
          value={sliderValues.seriousness}
          onValueChange={(value) =>
            setSliderValues({ ...sliderValues, seriousness: value })
          }
        />
        <p className="text-muted-foreground">Humor</p>
        <Slider
          value={sliderValues.humor}
          onValueChange={(value) =>
            setSliderValues({ ...sliderValues, humor: value })
          }
        />
      </div>
      <div className="rounded-lg border p-2">
        <div>
          <div className="bg-primary h-8 w-8 rounded-full" />
          <p>Your agent</p>
        </div>
        <div className="mt-4 rounded-md border">Some preview text</div>
      </div>
    </div>
  )
}
