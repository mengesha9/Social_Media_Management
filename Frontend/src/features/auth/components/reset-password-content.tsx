"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import ResetPasswordForm from "./agents/reset-password-form"

export default function ResetPasswordContent() {
  const searchParams = useSearchParams()
  const [code, setCode] = useState("")
  const [email, setEmail] = useState("")

  useEffect(() => {
    setCode(searchParams.get("code") || "")
    setEmail(searchParams.get("email") || "")
  }, [searchParams])

  return <ResetPasswordForm code={code} email={email} />
}
