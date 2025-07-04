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
    <div className="relative">
      <Textarea {...props} maxLength={maxLength} onChange={handleChange} />
      <p className="text-muted-foreground absolute right-0 text-right text-sm">
        {length}/{maxLength}
      </p>
    </div>
  )
}
