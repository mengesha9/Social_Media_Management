"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface PhoneNumberManagerProps {
  phoneNumbers: string[]
  onChange: (numbers: string[]) => void
  maxNumbers?: number
}

export function PhoneNumberManager({
  phoneNumbers,
  onChange,
  maxNumbers = 5,
}: PhoneNumberManagerProps) {
  const [newNumber, setNewNumber] = useState("")

  const addNumber = () => {
    const trimmed = newNumber.trim()

    if (!trimmed) {
      toast.error("Please enter a phone number")
      return
    }

    if (!trimmed.startsWith("+")) {
      toast.error("Phone number must start with + (international format)")
      return
    }

    const normalized = trimmed.replace(/[^\d+]/g, "")

    if (!/^\+[1-9]\d{1,14}$/.test(normalized)) {
      toast.error("Invalid phone number format. Use international format (e.g., +1 (555) 123-4567)")
      return
    }

    if (phoneNumbers.includes(trimmed)) {
      toast.error("This number is already added")
      return
    }

    if (phoneNumbers.length >= maxNumbers) {
      toast.error(`Maximum ${maxNumbers} phone numbers allowed`)
      return
    }

    onChange([...phoneNumbers, trimmed])
    setNewNumber("")
    toast.success("Phone number added")
  }

  const removeNumber = (number: string) => {
    onChange(phoneNumbers.filter((n) => n !== number))
    toast.success("Phone number removed")
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          type="tel"
          placeholder="+1 (555) 123-4567"
          value={newNumber}
          onChange={(e) => setNewNumber(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              addNumber()
            }
          }}
          className="flex-1"
        />
        <Button
          type="button"
          onClick={addNumber}
          disabled={phoneNumbers.length >= maxNumbers}
          size="sm"
        >
          <Plus className="mr-1 h-4 w-4" />
          Add
        </Button>
      </div>

      {phoneNumbers.length > 0 && (
        <div className="space-y-2">
          {phoneNumbers.map((number) => (
            <div key={number} className="bg-muted flex items-center justify-between rounded-md p-2">
              <span className="font-mono text-sm">{number}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => removeNumber(number)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <p className="text-muted-foreground text-xs">
        {phoneNumbers.length}/{maxNumbers} phone numbers added. Use international format (+country
        code).
      </p>
    </div>
  )
}
