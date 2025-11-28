import React, { useRef, useState } from "react"
import { Input } from "./input"
import { Button } from "./button"
import { PlusIcon, XIcon } from "lucide-react"
import { FieldError, Merge } from "react-hook-form"
import { z } from "zod"

// make this turn any url into the base and 1 path, if more paths, add ...
// example: https://www.google.com/search?q=hello -> google.com/search
// example: https://www.google.com/search/images?q=hello&p=2 -> google.com/search/...
// example: https://www.dominicclerici.com -> dominicclerici.com
// exmaple: http://localhost:3001/onboarding/research/new?step=references -> localhost:3001/onboarding/...

const displayLikeURL = (url: string) => {
  try {
    const urlObj = new URL(url)
    const pathArr = urlObj.pathname.split("/")
    if (pathArr.length > 1) {
      return `${urlObj.hostname}/${pathArr[1]}...`
    } else if (pathArr.length === 1) {
      return `${urlObj.hostname}/${pathArr[1]}`
    } else {
      return urlObj.hostname
    }
  } catch (e) {
    if (url.length > 30) {
      return url.slice(0, 30) + "..."
    }
    return url
  }
}

const constructErrorMessage = (
  formErrors: Merge<FieldError, (FieldError | undefined)[]>,
  values: string[],
) => {
  const errorIndexes = []
  for (let i = 0; i < values.length; i++) {
    if (formErrors[i]?.message) {
      errorIndexes.push(i)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      {errorIndexes.map((i) => (
        <p key={`arr_error_${i}`} className="text-destructive text-sm">
          &quot;
          {values[i].length > 25 ? values[i].slice(0, 25) + "..." : values[i]}
          &quot; {formErrors[i]?.message}
        </p>
      ))}
    </div>
  )
}

export default function ArrayInput({
  maxItems,
  value,
  onValueChange,
  displayLikeURLs = false,
  formErrors,
  itemValidationSchema,
  disabled = false,
  ...props
}: React.ComponentProps<"input"> & {
  maxItems: number
  value: string[]
  onValueChange: (value: string[]) => void
  displayLikeURLs?: boolean
  formErrors?: Merge<FieldError, (FieldError | undefined)[]> | undefined
  itemValidationSchema?: z.ZodSchema<string>
}) {
  const [currentInput, setCurrentInput] = useState("")
  const [validationError, setValidationError] = useState<string>("")
  const containerRef = useRef<HTMLDivElement>(null)

  const handleAddItem = () => {
    if (disabled || currentInput.length === 0) return

    if (itemValidationSchema) {
      try {
        itemValidationSchema.parse(currentInput)
        setValidationError("")
      } catch (error) {
        if (error instanceof z.ZodError) {
          setValidationError(
            // @ts-expect-error - zod error is not typed
            `"${currentInput}" ${error?.errors[0]?.message || "is an invalid input"}`,
          )
          return
        }
      }
    }

    if (value.length < maxItems) {
      onValueChange([...value, currentInput])
      setCurrentInput("")
      setValidationError("") // Clear validation error on successful add
    }
  }

  const handleInputChange = (inputValue: string) => {
    if (disabled) return
    setCurrentInput(inputValue)
    // Clear validation error when user starts typing
    if (validationError) {
      setValidationError("")
    }
  }

  const handleRemoveItem = (index: number) => {
    if (disabled) return
    onValueChange(value.filter((_, i) => i !== index))
  }

  return (
    <div className="flex flex-col gap-1" ref={containerRef}>
      <div className="flex items-center gap-2">
        <Input
          {...props}
          disabled={disabled}
          value={currentInput}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              handleAddItem()
            }
          }}
        />
        <Button
          variant="outline"
          size="icon-input"
          onClick={handleAddItem}
          disabled={disabled || currentInput.length === 0 || value.length >= maxItems}
          className="flex-shrink-0 rounded-md"
          type="button"
        >
          <PlusIcon className="size-4" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((item, index) => (
          <div
            key={`arr_item_${index}`}
            className={`flex items-center gap-2 rounded border pl-2 ${
              formErrors?.[index]
                ? "border-destructive bg-destructive-background text-destructive-foreground"
                : ""
            } ${disabled ? "opacity-60" : ""}`}
            style={{
              maxWidth: containerRef.current?.clientWidth,
            }}
          >
            <span className="line-clamp-1 text-sm text-ellipsis">
              {displayLikeURLs ? displayLikeURL(item) : item}
            </span>
            <Button
              variant="ghost"
              className="flex-shrink-0 rounded-none"
              size="icon-sm"
              type="button"
              onClick={() => handleRemoveItem(index)}
              disabled={disabled}
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        ))}
        <span className="text-muted-foreground text-sm">
          {value.length === 0
            ? disabled
              ? ""
              : `Press enter or click the (+) button to add items`
            : `${value.length}/${maxItems} items`}
        </span>
      </div>
      {validationError && <p className="text-destructive text-sm">{validationError}</p>}
      {formErrors && constructErrorMessage(formErrors, value)}
    </div>
  )
}
