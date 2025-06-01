"use client"
import React, { useEffect } from "react"

export default function PaymentSuccessClient() {
  useEffect(() => {
    const timer = setTimeout(async () => {
      window.location.reload()
    }, 5000)

    return () => clearTimeout(timer)
  }, [])
  return <></>
}
