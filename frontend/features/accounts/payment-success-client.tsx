"use client"

import { CheckCircle2Icon, Loader2Icon, XCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { trackSubscriptionStarted } from "@/lib/posthog-events"

export default function PaymentSuccessClient() {
  const router = useRouter()
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  )
  const updateCounterRef = useRef(0)
  const textRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const updatePaymentStatus = async () => {
      try {
        const fetchResponse = await fetch(
          "/api/payment-success-status?plan=monthly"
        )

        if (fetchResponse.status === 201) {
          setStatus("success")
          // Track successful subscription start
          trackSubscriptionStarted("monthly", "price_monthly") // Adjust price ID as needed
          setTimeout(() => {
            router.push("/dashboard/overview")
          }, 2000)
          return
        } else if (fetchResponse.status === 200) {
          if (updateCounterRef.current > 10) {
            setStatus("error")
            setTimeout(() => {
              router.push("/dashboard/overview?error=redirect")
            }, 2000)
            return
          }
          setTimeout(() => {
            updateCounterRef.current = updateCounterRef.current + 1
            updatePaymentStatus()
          }, 2000)
          return
        } else {
          setStatus("error")
          setTimeout(() => {
            router.push("/dashboard/overview?error=redirect")
          }, 2000)
          return
        }
      } catch (error) {
        console.log("Error: ", error)
        setStatus("error")
        setTimeout(() => {
          router.push("/dashboard/overview?error=redirect")
        }, 2000)
        return
      }
    }

    updatePaymentStatus()
  }, [])

  return (
    <>
      <div className="bg-background-elevated relative flex w-fit items-center rounded-lg border p-2">
        <div
          className={`${status === "loading" ? "bg-accent" : ""} ${status === "success" ? "border-success-border bg-success-background text-success-foreground" : ""} ${status === "error" ? "border-destructive-border bg-destructive-background text-destructive-foreground" : ""} rounded border p-2 transition-colors duration-200`}
        >
          {status === "loading" ? (
            <Loader2Icon className="h-5 w-5 animate-spin" />
          ) : null}
          {status === "success" ? (
            <CheckCircle2Icon className="h-5 w-5" />
          ) : null}
          {status === "error" ? <XCircleIcon className="h-5 w-5" /> : null}
        </div>
        <p
          ref={textRef}
          className="whitespace-nowrap"
          style={{
            marginLeft: status === "loading" ? 0 : "8px",
            transition:
              "width 0.3s ease-in-out, opacity 0.3s 0.3s ease-in-out, margin-left 0.3s ease-in-out",
            width: status === "loading" ? 0 : textRef.current?.scrollWidth,
            opacity: status === "loading" ? 0 : 1,
          }}
        >
          {status === "error"
            ? "Something went wrong."
            : "Success! Redirecting you now..."}
        </p>
      </div>
    </>
  )
}
