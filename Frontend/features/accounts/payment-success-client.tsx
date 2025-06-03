"use client"
import { useRouter } from "next/navigation"
import React, { useEffect } from "react"

export default function PaymentSuccessClient() {
  const router = useRouter()
  useEffect(() => {
    const timer = setTimeout(async () => {
      router.push("/onboarding/research")
    }, 5000)

    return () => clearTimeout(timer)
  }, [])
  return <></>
}
