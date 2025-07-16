import React from "react"
// import OverallFeedback from "./overall-feedback"
// import { Separator } from "@/components/ui/separator"
import CharacterFileHistory from "./char-history/character-file-history"

export default function AgentTraining() {
  return (
    <div className="flex flex-col gap-4 p-4">
      {/* <OverallFeedback />
      <Separator /> */}
      <div className="grid grid-cols-4 gap-4">
        <div className="col-span-4">
          <CharacterFileHistory />
        </div>
      </div>
    </div>
  )
}
