import { FormControl, FormItem } from "@/components/ui/form"
import { cn } from "@/lib/utils"
import FieldLabel from "./field-label"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { ChevronUpIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { FieldErrors } from "react-hook-form"
import { profileSchema } from "@/hooks/agents/zod"
import { z } from "zod"

type MessageExample = {
  user: string
  content: string
}

type InputFieldProps = {
  label: string
  description?: string
  onChange: (value: MessageExample[]) => void
  values: MessageExample[]
  required?: boolean
  direction?: "row" | "column"
  labelNote?: string
  options: { label: string; value: string }[]
  placeholder?: string
  dropdownMessage?: string
  agentName?: string
  errors: FieldErrors<z.infer<typeof profileSchema>> | undefined
}

export default function FieldMessage({
  label,
  description,
  onChange,
  values,
  required,
  direction = "row",
  labelNote,
  options,
  placeholder,
  dropdownMessage,
  agentName,
  errors,
}: InputFieldProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 2

  useEffect(() => {
    console.log("FieldMessage errors: ", errors)
    console.log(
      "FieldMessage errors.messageExamples: ",
      errors?.messageExamples
    )
    console.log(
      "FieldMessage typeof errors.messageExamples: ",
      typeof errors?.messageExamples
    )
  }, [errors])

  useEffect(() => {
    console.log("FieldMessage values: ", values)
  }, [values])

  useEffect(() => {
    if (currentPage > 0 && values.length <= currentPage * itemsPerPage) {
      setCurrentPage(currentPage - 1)
    }
  }, [values, currentPage])

  const handleAdd = () => {
    const newValues = [
      {
        user: "community_member",
        content: "",
      },
      {
        user: agentName || "agent name",
        content: "",
      },
    ]
    const updatedValues = [...values, ...newValues]
    onChange(updatedValues)
    const lastPage = Math.ceil(updatedValues.length / itemsPerPage)
    setCurrentPage(lastPage - 1)
  }

  const handleRemove = () => {
    const startIndex = currentPage * itemsPerPage
    const updatedValues = values.filter(
      (_, i) => i < startIndex || i >= startIndex + itemsPerPage
    )
    onChange(updatedValues)
  }

  const handleUpdateUser = (index: number, user: string) => {
    const updatedValues = [...values]
    updatedValues[index].user = user
    onChange(updatedValues)
  }

  const handleUpdateContent = (index: number, content: string) => {
    const updatedValues = [...values]
    updatedValues[index].content = content
    onChange(updatedValues)
  }

  const fieldErrorMessage = errors?.messageExamples &&
    errors?.messageExamples.message && (
      <div className="text-[0.8rem] font-medium text-destructive">
        {errors?.messageExamples?.message || "Error"}
      </div>
    )

  const contentErrorMessage = (index: number) => {
    if (
      errors?.messageExamples &&
      errors?.messageExamples[index] &&
      errors?.messageExamples[index].content
    ) {
      return (
        <div className="text-[0.8rem] font-medium text-destructive">
          {errors?.messageExamples[index].content.message || "Error"}
        </div>
      )
    }
  }

  return (
    <FormItem
      className={cn(
        "flex gap-2",
        direction === "row" && "flex-row",
        direction === "column" && "flex-col"
      )}
    >
      <FieldLabel
        label={label}
        description={description}
        direction={direction}
        required={required}
        labelNote={labelNote}
      />
      <FormControl>
        <div className="flex flex-col gap-4 w-full">
          <button
            onClick={handleAdd}
            className="group h-10 flex items-center justify-between px-3 py-1 bg-white border border-dashed border-gray-200 rounded-md w-full hover:border-solid hover:shadow-sm focus-visible:outline-none focus-visible:border-solid focus-visible:border-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
          >
            <span className="text-sm text-gray-500 group-hover:text-gray-700">
              {placeholder}
            </span>
            <PlusIcon className="w-4 h-4 text-gray-700" />
          </button>
          {values.length > 0 && (
            <div className="border border-gray-200 rounded-md p-4 flex flex-col gap-4">
              {values
                .slice(
                  currentPage * itemsPerPage,
                  (currentPage + 1) * itemsPerPage
                )
                .map((value, index) => {
                  const itemIndex = index + currentPage * itemsPerPage
                  return (
                    <div key={index} className="flex flex-col gap-2">
                      <FieldLabel
                        label={index === 0 ? "Message" : "Response"}
                        direction="column"
                        size="small"
                      />
                      {options.some(
                        (option) => option.value === value.user
                      ) && (
                        <div className="flex gap-2">
                          <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                className="h-10 px-3 flex justify-between items-center transition-all duration-300 text-left w-full"
                                type="button"
                              >
                                <span className="text-sm font-normal text-gray-700">
                                  {options.find(
                                    (option) => option.value === value.user
                                  )?.label || dropdownMessage}
                                </span>
                                {isOpen ? (
                                  <ChevronUpIcon />
                                ) : (
                                  <ChevronDownIcon />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="start"
                              side="bottom"
                              className="w-[400px]"
                            >
                              {options.map((option, index) => (
                                <DropdownMenuItem
                                  key={index}
                                  onClick={() =>
                                    handleUpdateUser(itemIndex, option.value)
                                  }
                                >
                                  {option.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <Button
                            variant="outline"
                            size="icon"
                            className="w-10 h-10"
                            onClick={handleRemove}
                            type="button"
                          >
                            <TrashIcon className="w-4 h-4 text-gray-700" />
                          </Button>
                        </div>
                      )}
                      <Textarea
                        value={value.content}
                        onChange={(e) =>
                          handleUpdateContent(itemIndex, e.target.value)
                        }
                        placeholder={
                          index === 0 ? "Enter Message" : "Enter Response"
                        }
                      />
                      {contentErrorMessage(itemIndex)}
                    </div>
                  )
                })}
            </div>
          )}
          {fieldErrorMessage}
          {values.length > itemsPerPage && (
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                disabled={currentPage === 0}
                type="button"
              >
                <ChevronLeftIcon className="w-4 h-4 text-gray-700" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() =>
                  setCurrentPage(
                    Math.min(
                      Math.floor((values.length - 1) / itemsPerPage),
                      currentPage + 1
                    )
                  )
                }
                disabled={(currentPage + 1) * itemsPerPage >= values.length}
                type="button"
              >
                <ChevronRightIcon className="w-4 h-4 text-gray-700" />
              </Button>
            </div>
          )}
        </div>
      </FormControl>
    </FormItem>
  )
}
