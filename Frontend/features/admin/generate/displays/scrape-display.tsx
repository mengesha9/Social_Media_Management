"use client"

import { Button } from "@/components/ui/button"
import { ScrapingResult, useGenerate } from "@/context/admin/generate-provider"
import { ChevronLeft, ChevronRight } from "lucide-react"

export function ScrapeDisplay() {
  const { scrapingResults, isGenerating, activePage, handlePageChange } =
    useGenerate()

  return (
    <div className="ml-3 flex flex-col gap-3">
      <div className="flex h-[calc(100vh-9rem)] flex-col gap-3">
        <div className="flex flex-1 flex-col gap-3 overflow-hidden rounded-md border border-gray-200 bg-white p-3 shadow-sm">
          {isGenerating ? (
            <p className="text-sm text-gray-500">Generating...</p>
          ) : scrapingResults ? (
            <pre className="h-full overflow-y-auto text-sm whitespace-pre-wrap text-gray-800">
              {JSON.stringify(scrapingResults[activePage], null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-gray-500">
              No scraping results available
            </p>
          )}
        </div>
      </div>
      {scrapingResults.length > 1 && (
        <ScrapeNavigation
          activePage={activePage}
          scrapingResults={scrapingResults}
          handlePageChange={handlePageChange}
        />
      )}
    </div>
  )
}

function ScrapeNavigation({
  activePage,
  scrapingResults,
  handlePageChange,
}: {
  activePage: number
  scrapingResults: ScrapingResult[]
  handlePageChange: (page: number) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-gray-700">
        <span className="font-medium">Active Page:</span> {activePage + 1} of{" "}
        {scrapingResults.length}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon"
          disabled={activePage <= 0}
          onClick={() => handlePageChange(activePage - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={activePage >= scrapingResults.length - 1}
          onClick={() => handlePageChange(activePage + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}
