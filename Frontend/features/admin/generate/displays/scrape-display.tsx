"use client"

import { Button } from "@/components/ui/button"
import { useGenerate } from "@/context/admin/generate-provider"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useEffect, useState } from "react"

export function ScrapeDisplay() {
  const { scrapingResults, isGenerating } = useGenerate()
  const [activePage, setActivePage] = useState(0)

  useEffect(() => {
    if (isGenerating) {
      setActivePage(0)
    }
  }, [isGenerating])

  const handlePageChange = (page: number) => {
    if (page < 0 || page >= scrapingResults.length) {
      return
    }
    setActivePage(page)
  }

  return (
    <div className="ml-3 flex flex-col gap-3">
      <div className="flex h-[calc(100vh-8rem)] flex-col gap-3">
        {scrapingResults.length > 1 && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 p-1 px-2">
              <p className="text-sm text-gray-700">
                <span className="font-medium">Active Page:</span>{" "}
                {activePage + 1} of {scrapingResults.length}
              </p>
            </div>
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
        )}
        <div className="flex flex-1 flex-col gap-3 rounded-md border border-gray-200 bg-white p-3 shadow-sm">
          {isGenerating ? (
            <p className="text-sm text-gray-500">Generating...</p>
          ) : scrapingResults ? (
            <pre className="overflow-auto text-sm whitespace-pre-wrap text-gray-800">
              {JSON.stringify(scrapingResults[activePage], null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-gray-500">
              No scraping results available
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
