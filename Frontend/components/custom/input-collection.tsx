import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react"
import { useState, useEffect } from "react"

export default function InputCollection({
  field,
  placeholder,
  buttonText,
  limit,
}: {
  field: { value: string[]; onChange: (value: string[]) => void }
  placeholder: string
  buttonText: string
  limit?: number
}) {
  const [activePage, setActivePage] = useState(0)
  const itemsPerPage = 3

  const totalPages = Math.max(1, Math.ceil(field.value.length / itemsPerPage))

  useEffect(() => {
    if (activePage > totalPages - 1) {
      setActivePage(totalPages - 1)
    }
  }, [field.value.length, totalPages, activePage])

  const startIndex = activePage * itemsPerPage
  const values = field.value.slice(startIndex, startIndex + itemsPerPage)

  const handlePageChange = (page: number) => {
    if (page >= 0 && page < totalPages) {
      setActivePage(page)
    }
  }

  const isNextDisabled = activePage >= totalPages - 1
  const isPreviousDisabled = activePage <= 0

  const handleAdd = () => {
    if (limit && field.value.length >= limit) return
    field.onChange(["", ...field.value])
    setActivePage(0)
  }

  const handleDelete = (idx: number) => {
    const globalIndex = startIndex + idx
    const newItems = [...field.value]
    newItems.splice(globalIndex, 1)
    field.onChange(newItems)

    if (activePage * itemsPerPage >= newItems.length && activePage > 0) {
      setActivePage(activePage - 1)
    }
  }

  const handleChange = (idx: number, text: string) => {
    const globalIndex = startIndex + idx
    const newItems = [...field.value]
    newItems[globalIndex] = text
    field.onChange(newItems)
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        variant="outline"
        type="button"
        onClick={handleAdd}
        className="flex h-10 flex-row items-center justify-between border-dashed border-gray-300 px-3 font-normal opacity-70 transition-all duration-200 ease-in-out hover:border-solid hover:border-gray-200 hover:bg-white hover:opacity-100"
      >
        {buttonText ?? "Add Item"}
        <Plus className="h-4 w-4" />
      </Button>

      <div className="flex w-full flex-col gap-2">
        {values.map((item, idx) => (
          <div key={startIndex + idx} className="flex flex-row items-center gap-2">
            <Input
              value={item}
              placeholder={placeholder}
              onChange={(e) => handleChange(idx, e.target.value)}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              type="button"
              className="group h-10 w-10"
              onClick={() => handleDelete(idx)}
            >
              <Trash2 className="h-4 w-4 text-gray-500 transition-all duration-200 ease-in-out group-hover:text-gray-700" />
            </Button>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-2">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              type="button"
              onClick={() => handlePageChange(activePage - 1)}
              disabled={isPreviousDisabled}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              type="button"
              onClick={() => handlePageChange(activePage + 1)}
              disabled={isNextDisabled}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="text-sm text-gray-500">
            Page {activePage + 1} of {totalPages}
          </div>
        </div>
      )}
    </div>
  )
}