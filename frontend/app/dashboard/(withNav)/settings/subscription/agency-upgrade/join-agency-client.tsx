"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import requestWithOrganizationJoinCode from "@/mutations/agency/requestWithOrganizationJoinCode"
import { scrambleJoinCode } from "@/utils/joinCodes"
import { Building2, CheckCircle2, Clock, Users } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

export default function JoinAgencyClient() {
  const [joinCode, setJoinCode] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleJoin = async () => {
    const trimmedCode = joinCode.trim()

    if (!trimmedCode) {
      toast.error("Please enter a join code")
      return
    }

    // Validate join code format: must be exactly 6 digits
    if (!/^\d{6}$/.test(trimmedCode)) {
      toast.error("Join code must be exactly 6 digits")
      return
    }

    setIsLoading(true)
    try {
      const { error } = await requestWithOrganizationJoinCode(scrambleJoinCode(trimmedCode))
      setIsLoading(false)

      if (error) {
        toast.error(error)
        return
      }

      toast.success("Request to join agency sent successfully")
      router.push("/dashboard/overview")
    } catch (error) {
      setIsLoading(false)
      toast.error("Failed to send join request. Please try again.")
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !isLoading) {
      handleJoin()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Section */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Join Existing Agency</h1>
        <p className="text-muted-foreground text-sm">
          Enter the join code provided by your agency to request access. You'll need approval from
          an agency admin before you can join.
        </p>
      </div>

      <Separator />

      {/* Main Content - Two Column Layout */}
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        {/* Join Form Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 flex h-10 w-10 items-center justify-center rounded-lg">
                <Building2 className="text-primary h-5 w-5" />
              </div>
              <div>
                <CardTitle>Enter Join Code</CardTitle>
                <CardDescription className="mt-1">
                  Ask your agency administrator for the 6-digit join code
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="join-code">Join Code</Label>
              <Input
                id="join-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="000000"
                value={joinCode}
                onChange={(e) => {
                  // Only allow numeric input
                  const value = e.target.value.replace(/\D/g, "")
                  if (value.length <= 6) {
                    setJoinCode(value)
                  }
                }}
                onKeyDown={handleKeyDown}
                maxLength={6}
                disabled={isLoading}
                className="text-center font-mono text-2xl tracking-[0.5em]"
              />
              <p className="text-muted-foreground text-xs">
                Enter the 6-digit code provided by your agency administrator
              </p>
            </div>
            <Button
              onClick={handleJoin}
              loading={isLoading}
              disabled={isLoading || !/^\d{6}$/.test(joinCode.trim())}
              size="lg"
              className="w-full"
            >
              Request to Join
            </Button>
          </CardContent>
        </Card>

        {/* Information Card */}
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">How it works</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex gap-3">
                <div className="bg-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                  <Users className="text-muted-foreground h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-medium">Request Access</h4>
                  <p className="text-muted-foreground text-xs">
                    Submit your join request using the code provided by your agency
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="bg-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                  <Clock className="text-muted-foreground h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-medium">Wait for Approval</h4>
                  <p className="text-muted-foreground text-xs">
                    An agency administrator will review and approve your request
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="bg-muted flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                  <CheckCircle2 className="text-muted-foreground h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-medium">Get Started</h4>
                  <p className="text-muted-foreground text-xs">
                    Once approved, you'll have access to your agency's resources
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="flex flex-col gap-2">
                <h4 className="text-sm font-medium">Need help?</h4>
                <p className="text-muted-foreground text-xs">
                  Contact your agency administrator if you don't have a join code or need assistance
                  with the joining process.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
