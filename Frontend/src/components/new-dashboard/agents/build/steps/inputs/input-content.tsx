import { Input } from "@/components/new-dashboard/ui/input"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Plus, Trash } from "lucide-react"
import { useState } from "react"

export default function InputContent({ field }: { field: any }) {
  const [currentIndex, setCurrentIndex] = useState(0)

  const handleAdd = () => {
    const newItems = [...field.value]
    newItems.push({ user: "", content: "" })
    field.onChange(newItems)
    setCurrentIndex(newItems.length - 1)
  }

  const handleRemove = () => {
    if (field.value.length === 1) {
      return
    }
    const newItems = [...field.value]
    newItems.splice(currentIndex, 1)
    field.onChange(newItems)
    setCurrentIndex(0)
  }

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1)
    }
  }

  const handleNext = () => {
    if (currentIndex < field.value.length - 1) {
      setCurrentIndex(currentIndex + 1)
    }
  }

  const isNextDisabled = currentIndex === field.value.length - 1
  const isPreviousDisabled = currentIndex === 0

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex flex-col gap-2 border border-gray-200 rounded-md p-3">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">User</span>
          <Input
            value={field.value[currentIndex].user}
            onChange={(e) => {
              const newItems = [...field.value]
              newItems[currentIndex].user = e.target.value
              field.onChange(newItems)
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Content</span>
          <Input
            value={field.value[currentIndex].content}
            onChange={(e) => {
              const newItems = [...field.value]
              newItems[currentIndex].content = e.target.value
              field.onChange(newItems)
            }}
          />
        </div>
      </div>
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button
            onClick={handleRemove}
            size="icon"
            variant="outline"
            type="button"
          >
            <Trash className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleAdd}
            size="sm"
            variant="outline"
            className="h-9"
            type="button"
          >
            <Plus className="w-4 h-4" />
            Create New Example
          </Button>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={handlePrevious}
            disabled={isPreviousDisabled}
            size="icon"
            variant="outline"
            type="button"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleNext}
            disabled={isNextDisabled}
            size="icon"
            variant="outline"
            type="button"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
