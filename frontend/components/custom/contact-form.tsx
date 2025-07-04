"use client"

import React, { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ContactFormData,
  contactFormSchema,
} from "@/schemas/landing/contact-form-schema"
import { submitContactForm } from "@/mutations/landing/submit-contact-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { toast } from "@/utils/toast"

interface ContactFormProps {
  onSuccess?: () => void
}

export default function ContactForm({ onSuccess }: ContactFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
  })

  const onSubmit = async (data: ContactFormData) => {
    setIsSubmitting(true)

    try {
      const result = await submitContactForm(data)

      if (result.error) {
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        })
      } else {
        toast({
          title: "Message sent!",
          description:
            "We've received your message and will get back to you wickedly fast.",
          variant: "success",
        })
        reset()

        // Store success state in localStorage for persistence
        localStorage.setItem("did_submit_contact", "true")

        // Call the onSuccess callback if provided
        if (onSuccess) {
          onSuccess()
        }
      }
    } catch (error) {
      console.error("Error submitting form:", error)
      toast({
        title: "Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="name" className="text-foreground text-sm font-medium">
          Name *
        </Label>
        <Input
          id="name"
          type="text"
          placeholder=""
          {...register("name")}
          className={errors.name ? "border-destructive" : ""}
          disabled={isSubmitting}
        />
        {errors.name && (
          <p className="text-destructive text-sm">{errors.name.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-foreground text-sm font-medium">
          Email *
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="support@squiblabs.ai"
          {...register("email")}
          className={errors.email ? "border-destructive" : ""}
          disabled={isSubmitting}
        />
        {errors.email && (
          <p className="text-destructive text-sm">{errors.email.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label
          htmlFor="message"
          className="text-foreground text-sm font-medium"
        >
          Message *
        </Label>
        <Textarea
          id="message"
          placeholder="Tell us about your question or how we can help..."
          rows={4}
          {...register("message")}
          className={errors.message ? "border-destructive" : ""}
          disabled={isSubmitting}
        />
        {errors.message && (
          <p className="text-destructive text-sm">{errors.message.message}</p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Sending...
          </>
        ) : (
          "Send Message"
        )}
      </Button>
    </form>
  )
}
