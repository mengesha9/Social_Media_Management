import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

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
  const totalPages = Math.ceil(field.value?.length / itemsPerPage)
  const values = field.value?.slice(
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
    <div className="flex w-full flex-col gap-2">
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
        className="flex h-10 flex-row items-center justify-between border-dashed border-gray-300 px-3 font-normal opacity-70 transition-all duration-200 ease-in-out hover:border-solid hover:border-gray-200 hover:bg-white hover:opacity-100"
      >
        {buttonText || "Add Item"}
        <Plus className="h-4 w-4" />
      </Button>
      <div className="flex w-full flex-col gap-2">
        {values?.map((item: string, index: number) => (
          <div key={index} className="flex flex-row items-center gap-2">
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
              className="group h-10 w-10"
              onClick={() => {
                const newItems = [...field.value]
                newItems.splice(index, 1)
                field.onChange(newItems)
              }}
            >
              <Trash2 className="h-4 w-4 text-gray-500 transition-all duration-200 ease-in-out group-hover:text-gray-700" />
            </Button>
          </div>
        ))}
      </div>
      {values?.length > 0 && totalPages > 1 && (
        <div className="flex flex-row justify-end gap-2">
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
      )}
    </div>
  )
}
