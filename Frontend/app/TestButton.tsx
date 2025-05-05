"use client"
import { Button } from "@/components/ui/button"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import React from "react"

export default function TestButton() {
  const handleClick = async () => {
    const response = await fetchWithAuthClient(
      `${process.env.NEXT_PUBLIC_GO_API_URL}/analytics/submit-raw-job?agentId=182487aa-1010-4ff5-be03-5e2d9f0d75c5&username=JacobCleme30055&timeRange=30d`,
      {
        method: "POST",
      }
    )
    const data = await response.json()
    console.log(data)
  }
  return (
    <Button className="fixed top-4 right-4" onClick={handleClick}>
      Test the thing
    </Button>
  )
}
