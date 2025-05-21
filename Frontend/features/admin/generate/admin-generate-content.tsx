"use client"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { ScrapeDisplay } from "./displays/scrape-display"
import { ApplyActionForm } from "./forms/apply-action"
import { PromptActionForm } from "./forms/prompt-action"
import { ScrapeActionForm } from "./forms/scrape-action"

export default function AdminGenerateContext() {
  return (
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel defaultSize={50}>
        <div className="mr-3 flex flex-col gap-3">
          <ScrapeActionForm />
          <PromptActionForm />
          <ApplyActionForm />
        </div>
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel defaultSize={50}>
        <ScrapeDisplay />
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
