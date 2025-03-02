"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline"

import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"
import { FormControl, FormMessage } from "@/components/ui/form"
import { FormItem } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type InputFieldProps = {
  id?: string
  label: string
  description?: string
  onChange: (value: string) => void
  value: string
  direction?: "row" | "column"
  required?: boolean
  type?: "text" | "textarea" | "password"
}

export default function FieldInput({
  id,
  label,
  description,
  onChange,
  value,
  direction = "row",
  required = false,
  type = "text",
}: InputFieldProps) {
  const [showPassword, setShowPassword] = useState(false)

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
        htmlFor={label}
      />
      <div className="flex flex-col gap-2 w-full">
        <FormControl>
          {type === "text" ? (
            <Input
              onChange={(e) => onChange(e.target.value)}
              value={value}
              className="w-full"
              id={id}
            />
          ) : type === "textarea" ? (
            <Textarea
              onChange={(e) => onChange(e.target.value)}
              value={value}
              className="w-full"
              rows={4}
              id={id}
            />
          ) : (
            <div className="flex items-center gap-2 h-10 w-full rounded-md border border-input px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-within:outline-none focus-within:ring-1 focus-within:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm">
              <input
                type={showPassword ? "text" : "password"}
                className="flex-1 h-full outline-none"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                id={id}
              />
              <button
                className="w-5 h-5 outline-none"
                onClick={() => setShowPassword(!showPassword)}
                type="button"
              >
                {showPassword ? (
                  <EyeIcon className="w-4 h-4 text-gray-700" />
                ) : (
                  <EyeSlashIcon className="w-4 h-4 text-gray-700" />
                )}
              </button>
            </div>
          )}
        </FormControl>
        <FormMessage />
      </div>
    </FormItem>
  )
}
