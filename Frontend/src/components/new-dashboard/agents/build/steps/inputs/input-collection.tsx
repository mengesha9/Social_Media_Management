import { Button } from "@/components/new-dashboard/ui/button"
import { Input } from "@/components/new-dashboard/ui/input"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

export default function InputCollection({
  field,
  placeholder,
  buttonText,
  limit,
}: {
  field: any
  placeholder: string
  buttonText: string
  limit?: number
}) {
  const [activePage, setActivePage] = useState(0)

  const itemsPerPage = 3
  const totalPages = Math.ceil(field.value.length / itemsPerPage)
  const values = field.value.slice(
    activePage * itemsPerPage,
    (activePage + 1) * itemsPerPage
  )

  const handlePageChange = (page: number) => {
    if (page >= 0 && page < totalPages) {
      setActivePage(page)
    }
  }

  const isNextDisabled = activePage === totalPages - 1
  const isPreviousDisabled = activePage === 0

  return (
    <div className="flex flex-col gap-2 w-full">
      <Button
        variant="outline"
        type="button"
        onClick={() => {
          if (limit && field.value.length >= limit) {
            return
          }
          const newItems = ["", ...field.value]
          field.onChange(newItems)
        }}
        className="flex flex-row justify-between items-center px-3 h-10 font-normal border-dashed border-gray-300 opacity-70 hover:opacity-100 hover:border-solid hover:border-gray-200 hover:bg-white transition-all duration-200 ease-in-out"
      >
        {buttonText || "Add Item"}
        <Plus className="w-4 h-4" />
      </Button>
      <div className="flex flex-col gap-2 w-full">
        {values.map((item: any, index: number) => (
          <div key={index} className="flex flex-row gap-2 items-center">
            <Input
              value={item}
              placeholder={placeholder}
              onChange={(e) => {
                const newItems = [...field.value]
                newItems[index] = e.target.value
                field.onChange(newItems)
              }}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              type="button"
              className="h-10 w-10 group"
              onClick={() => {
                const newItems = [...field.value]
                newItems.splice(index, 1)
                field.onChange(newItems)
              }}
            >
              <Trash2 className="w-4 h-4 text-gray-500 group-hover:text-gray-700 transition-all duration-200 ease-in-out" />
            </Button>
          </div>
        ))}
      </div>
      <div
        className={cn(
          "flex flex-row gap-2 justify-end",
          values.length === 0 || totalPages === 1 ? "hidden" : ""
        )}
      >
        <Button
          variant="outline"
          size="icon"
          type="button"
          onClick={() => handlePageChange(activePage - 1)}
          disabled={isPreviousDisabled}
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          type="button"
          onClick={() => handlePageChange(activePage + 1)}
          disabled={isNextDisabled}
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
