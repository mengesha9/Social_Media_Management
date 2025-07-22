import React, { useEffect, useState } from "react"
import { Textarea } from "./textarea"

export default function TextareaWithLimit({
  maxLength,
  ...props
}: React.ComponentProps<"textarea"> & { maxLength: number }) {
  const [length, setLength] = useState(0)

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setLength(e.target.value.length)
    props.onChange?.(e)
  }

  useEffect(() => {
    if (typeof props.value === "string") {
      setLength(props.value.length)
    }
  }, [props.value])

  return (
    <div className="relative w-full">
      <Textarea {...props} maxLength={maxLength} onChange={handleChange} />
      <p className="text-muted-foreground absolute right-2 bottom-2 text-right text-sm bg-background/80 px-1 rounded">
        {length}/{maxLength}
      </p>
    </div>
  )
}
