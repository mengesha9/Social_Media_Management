"use client"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { useGenerate } from "@/context/admin/generate-provider"
import { ApplyActionForm } from "./actions-forms/apply-action"
import { PromptActionForm } from "./actions-forms/prompt-action"
import { ScrapeActionForm } from "./actions-forms/scrape-action"

export default function AdminGenerateContext() {
  const { scrapingResults, isGenerating } = useGenerate()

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
        <div className="ml-3 flex flex-col gap-3">
          <div className="sticky top-0 flex h-[calc(100vh-8rem)] flex-col gap-3 rounded-md border border-gray-200 bg-white p-3 shadow-sm">
            {isGenerating ? (
              <p className="text-sm text-gray-500">Generating...</p>
            ) : scrapingResults ? (
              <pre className="overflow-auto text-sm whitespace-pre-wrap text-gray-800">
                {JSON.stringify(scrapingResults, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-gray-500">
                No scraping results available
              </p>
            )}
          </div>
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
