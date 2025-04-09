"use client"

import NoAgents from "../agent/no-agents"
import DialogFreeStart from "../dialogs/dialog-free-start"
import DialogTimeRange from "../dialogs/dialog-time-range"

export default function NoAgentsView() {
  return (
    <>
      {/* <DialogFreeStart open={open} onOpenChange={setOpen} /> */}
      {/* <DialogTimeRange open={open} onOpenChange={setOpen} /> */}
      <div>
        <NoAgents message="You haven't built or deployed any agents yet. Get started by creating your first Twitter agent and see the platform in action. More agent options are being added soon!" />
      </div>
    </>
  )
}
