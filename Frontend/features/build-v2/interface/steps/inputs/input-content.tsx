import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash,
} from "lucide-react"
import { useState } from "react"

type InputMessageExampleSchema = {
  user: string
  content: {
    text: string
  }
}[]

export default function InputContent({
  field,
}: {
  field: {
    value: InputMessageExampleSchema
    onChange: (value: InputMessageExampleSchema) => void
  }
}) {
  console.log("InputContent", field.value)

  // Set the initial state for the current index to 0
  const [currentIndex, setCurrentIndex] = useState(0)

  const handleAdd = () => {
    const newItems = [...field.value]
    newItems.push({ user: "", content: { text: "" } })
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

  const userOptions = [
    { label: "Community Member", value: "community_member" },
    { label: "Investor", value: "investor" },
    { label: "Industry Peer", value: "industry_peer" },
    { label: "New Founder", value: "new_founder" },
    { label: "Friend", value: "friend" },
    { label: "Customer", value: "customer" },
    { label: "Competitor", value: "competitor" },
    { label: "Celebrity", value: "celebrity" },
  ]

  const findUserLabel = (value: string) => {
    return userOptions.find((user) => user.value === value)?.label
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-3">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">User</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="flex w-full justify-between px-3 font-normal"
              >
                {findUserLabel(field.value?.[currentIndex]?.user) ||
                  "Select User"}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[200px]">
              {userOptions.map((option) => {
                const isSelected =
                  field.value?.[currentIndex]?.user === option.value
                const findLabel = findUserLabel(option.value)

                return (
                  <DropdownMenuItem
                    key={option.value}
                    onClick={() => {
                      const newItems = [...field.value]
                      newItems[currentIndex].user = option.value
                      field.onChange(newItems)
                    }}
                    className="flex items-center justify-between"
                  >
                    {findLabel}
                    {isSelected && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Content</span>
          <Textarea
            value={field.value?.[currentIndex]?.content?.text || ""}
            rows={5}
            onChange={(e) => {
              const newItems = [...field.value]
              newItems[currentIndex].content.text = e.target.value
              field.onChange(newItems)
            }}
          />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            onClick={handleRemove}
            size="icon"
            variant="outline"
            type="button"
          >
            <Trash className="h-4 w-4" />
          </Button>
          <Button
            onClick={handleAdd}
            size="sm"
            variant="outline"
            className="h-9"
            type="button"
          >
            <Plus className="h-4 w-4" />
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
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            onClick={handleNext}
            disabled={isNextDisabled}
            size="icon"
            variant="outline"
            type="button"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
