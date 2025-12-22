"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  getReferralCode,
  getReferralStats,
  getReferralsList,
  getTierConfigs,
  getUserAgencyRole,
} from "@/fetches/referrals/getReferralData"
import { CheckCircle2, Clock, Copy, DollarSign, RefreshCw, TrendingUp, Users } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { useEffect, useRef, useState } from "react"

export default function ReferralsPageClient() {
  const [referralCode, setReferralCode] = useState<string>("")
  const [stats, setStats] = useState<any>(null)
  const [referrals, setReferrals] = useState<any[]>([])
  const [tiers, setTiers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [referralLink, setReferralLink] = useState<string>("")
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date())
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const isVisibleRef = useRef(true)
  const [userRole, setUserRole] = useState<{
    isAgencyUser: boolean
    role: string | null
    canAccess: boolean
    isViewOnly: boolean
  } | null>(null)

  // Extract loadData function for reuse
  const loadData = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true)
      }

      // First, get the user role to determine access level
      const roleResult = await getUserAgencyRole()

      if (roleResult.data) {
        setUserRole(roleResult.data)
      }

      // Check for role fetch error
      if (roleResult.error) {
        setError(`Failed to load user role: ${roleResult.error}`)
        return
      }

      // Fetch all referral data for all users (including viewers for read-only viewing)
      // Viewers can see the data, they just can't interact with it
      const [codeResult, statsResult, referralsResult, tiersResult] = await Promise.all([
        getReferralCode(),
        getReferralStats(),
        getReferralsList(),
        getTierConfigs(),
      ])

      if (codeResult.data) setReferralCode(codeResult.data.code)
      if (statsResult.data) setStats(statsResult.data)
      if (referralsResult.data) setReferrals(referralsResult.data)
      if (tiersResult.data) setTiers(tiersResult.data)

      // Check for errors in responses - show the actual error message
      if (codeResult.error) {
        setError(`Failed to load referral code: ${codeResult.error}`)
      } else if (statsResult.error) {
        setError(`Failed to load referral statistics: ${statsResult.error}`)
      } else if (referralsResult.error) {
        setError(`Failed to load referrals list: ${referralsResult.error}`)
      } else if (tiersResult.error) {
        setError(`Failed to load tier information: ${tiersResult.error}`)
      } else {
        setError(null)
      }

      setLastUpdated(new Date())
    } catch (error) {
      console.error("Error loading referral data:", error)
      if (!isRefresh) {
        setError("Network error. Please check your connection and try again.")
      }
      // Don't show error for refresh failures to avoid disrupting UX
    } finally {
      setLoading(false)
      if (isRefresh) {
        setIsRefreshing(false)
      }
    }
  }

  // Initial load
  useEffect(() => {
    loadData()
  }, [])

  // Set up polling for real-time updates
  useEffect(() => {
    // Set up page visibility detection
    const handleVisibilityChange = () => {
      isVisibleRef.current = !document.hidden

      if (document.hidden) {
        // Page is hidden, clear interval
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
          intervalRef.current = null
        }
      } else {
        // Page is visible, restart polling
        if (!intervalRef.current) {
          intervalRef.current = setInterval(() => {
            if (isVisibleRef.current && !loading) {
              loadData(true)
            }
          }, 15000) // Poll every 15 seconds
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    // Start initial polling if page is visible
    if (!document.hidden) {
      intervalRef.current = setInterval(() => {
        if (isVisibleRef.current && !loading) {
          loadData(true)
        }
      }, 15000) // Poll every 15 seconds
    }

    // Cleanup on unmount
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [loading])

  // Generate referral link when code is available (client-side only)
  useEffect(() => {
    if (referralCode && typeof window !== "undefined") {
      const origin = window.location.origin
      setReferralLink(`${origin}/accounts/sign-up?ref=${referralCode}`)
    } else if (referralCode) {
      // Fallback for SSR or when window is not available
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001"
      setReferralLink(`${appUrl}/accounts/sign-up?ref=${referralCode}`)
    }
  }, [referralCode])

  const copyToClipboard = () => {
    if (userRole?.isViewOnly) {
      return
    }
    navigator.clipboard.writeText(referralLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const getTierLabel = (tier: string) => {
    switch (tier) {
      case "tier_1":
        return "Tier 1"
      case "tier_2":
        return "Tier 2"
      case "tier_3":
        return "Tier 3"
      default:
        return tier
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "signup":
        return (
          <span
            role="status"
            aria-label="Referral status: Signed Up"
            className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800"
          >
            <Clock className="size-3" aria-hidden="true" />
            Signed Up
          </span>
        )
      case "verified":
        return (
          <span
            role="status"
            aria-label="Referral status: Verified"
            className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800"
          >
            <Clock className="size-3" aria-hidden="true" />
            Verified
          </span>
        )
      case "activated":
        return (
          <span
            role="status"
            aria-label="Referral status: Activated"
            className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800"
          >
            <CheckCircle2 className="size-3" aria-hidden="true" />
            Activated
          </span>
        )
      default:
        return (
          <span role="status" aria-label={`Referral status: ${status}`}>
            {status}
          </span>
        )
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto max-w-7xl px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="bg-muted h-32 rounded-lg" />
          <div className="bg-muted h-64 rounded-lg" />
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-foreground text-3xl font-bold">Referral Program</h1>
            <p className="text-muted-foreground mt-2">
              Refer other agencies to Squib and earn rewards when they activate their account
            </p>
          </div>
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            {isRefreshing && <RefreshCw className="size-4 animate-spin" aria-hidden="true" />}
            <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="mb-8">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
            <Users className="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalReferrals || 0}</div>
            <p className="text-muted-foreground text-xs">
              {stats?.activatedReferrals || 0} of {stats?.totalReferrals || 0} activated
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Commissions</CardTitle>
            <Clock className="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats?.pendingCommissions || "0.00"}</div>
            <p className="text-muted-foreground text-xs">To be paid out</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lifetime Earnings</CardTitle>
            <DollarSign className="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats?.lifetimeEarnings || "0.00"}</div>
            <p className="text-muted-foreground text-xs">Total earned</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Tier</CardTitle>
            <TrendingUp className="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getTierLabel(stats?.currentTier)}</div>
            {stats?.nextTier && (
              <p className="text-muted-foreground text-xs">
                {stats.nextTier.referralsNeeded} more to {getTierLabel(stats.nextTier.tier)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Referral Link Card */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Your Referral Link</CardTitle>
          <CardDescription>Share this link with other agencies to track referrals</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="bg-muted flex-1 rounded-md border px-4 py-2 font-mono text-sm">
              {referralLink}
            </div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button
                      onClick={copyToClipboard}
                      variant="outline"
                      className="gap-2"
                      disabled={userRole?.isViewOnly}
                      aria-label={
                        copied
                          ? "Referral link copied to clipboard"
                          : "Copy referral link to clipboard"
                      }
                    >
                      <Copy className="size-4" aria-hidden="true" />
                      {copied ? "Copied!" : "Copy"}
                    </Button>
                  </div>
                </TooltipTrigger>
                {userRole?.isViewOnly && (
                  <TooltipContent>
                    <p>Viewers can only view referral actions. Members and above can copy links.</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>

          <div className="flex gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button
                      onClick={() => setShowQR(!showQR)}
                      variant="outline"
                      size="sm"
                      disabled={userRole?.isViewOnly}
                      aria-label={showQR ? "Hide QR code" : "Show QR code for referral link"}
                    >
                      {showQR ? "Hide" : "Show"} QR Code
                    </Button>
                  </div>
                </TooltipTrigger>
                {userRole?.isViewOnly && (
                  <TooltipContent>
                    <p>
                      Viewers can only view referral actions. Members and above can access QR codes.
                    </p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>

          {showQR && (
            <div className="bg-muted flex justify-center rounded-md p-4">
              <QRCodeSVG value={referralLink} size={200} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tier Progress */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Referral Tiers</CardTitle>
          <CardDescription>Earn more rewards as you refer more agencies</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {tiers.map((tier) => {
              const isCurrentTier = tier.tier === stats?.currentTier
              const isCompleted =
                stats?.activatedReferrals >= tier.minReferrals &&
                (!tier.maxReferrals || stats?.activatedReferrals <= tier.maxReferrals)

              return (
                <div
                  key={tier.id}
                  className={`border-l-4 p-4 ${
                    isCurrentTier
                      ? "border-primary bg-primary/5"
                      : isCompleted
                        ? "border-green-500 bg-green-50"
                        : "border-muted bg-muted/5"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">
                        {getTierLabel(tier.tier)}
                        {isCurrentTier && (
                          <span className="bg-primary text-primary-foreground ml-2 rounded-full px-2 py-0.5 text-xs">
                            Current
                          </span>
                        )}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        {tier.minReferrals} - {tier.maxReferrals || "∞"} activated referrals
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{tier.activationRewardDescription}</p>
                      <p className="text-muted-foreground text-sm">
                        ${tier.activationRewardAmount} per activation
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Referrals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Your Referrals</CardTitle>
          <CardDescription>Track the status of agencies you've referred</CardDescription>
        </CardHeader>
        <CardContent>
          {referrals.length === 0 ? (
            <Alert>
              <AlertTitle>No referrals yet</AlertTitle>
              <AlertDescription>
                Start sharing your referral link to track agencies you refer!
              </AlertDescription>
            </Alert>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agency</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Sign-up Date</TableHead>
                    <TableHead>Activated Date</TableHead>
                    <TableHead className="text-right">Reward</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {referrals.map((referral) => (
                    <TableRow key={referral.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {referral.referredUser?.fullName || referral.referredName || "Pending"}
                          </div>
                          <div className="text-muted-foreground text-sm">
                            {referral.referredUser?.email || referral.referredEmail}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(referral.status)}</TableCell>
                      <TableCell>
                        {referral.signupAt ? new Date(referral.signupAt).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell>
                        {referral.activatedAt
                          ? new Date(referral.activatedAt).toLocaleDateString()
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {referral.rewards.length > 0 ? (
                          <div>
                            <div className="font-medium">
                              ${referral.rewards[0].rewardAmount || "0.00"}
                            </div>
                            <div className="text-muted-foreground text-xs capitalize">
                              {referral.rewards[0].status}
                            </div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
