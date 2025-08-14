"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Sparkles, Loader2 } from "lucide-react"
import { UserInfo } from "@/types/user"
import { purchaseLeadCredits } from "@/mutations/stripe/purchaseLeadCredits"
import { toast } from "@/utils/toast"

interface LeadCreditsCardProps {
  user: UserInfo
  compact?: boolean
}

type PackType = "10-pack" | "50-pack" | "100-pack" | "250-pack"

interface CreditPack {
  id: PackType
  credits: number
  standardPrice: number
  proPrice: number
  savings?: number
  popular?: boolean
}

const CREDIT_PACKS: CreditPack[] = [
  {
    id: "10-pack",
    credits: 10,
    standardPrice: 16,
    proPrice: 9.50,
  },
  {
    id: "50-pack",
    credits: 50,
    standardPrice: 70,
    proPrice: 40,
    savings: 12.5,
  },
  {
    id: "100-pack",
    credits: 100,
    standardPrice: 120,
    proPrice: 70,
    savings: 25,
    popular: true,
  },
  {
    id: "250-pack",
    credits: 250,
    standardPrice: 250,
    proPrice: 150,
    savings: 37.5,
  },
]

export function LeadCreditsCard({ user, compact = false }: LeadCreditsCardProps) {
  const [selectedPack, setSelectedPack] = useState<PackType>("50-pack")
  const [isLoading, setIsLoading] = useState(false)
  const [showQuickPurchase, setShowQuickPurchase] = useState(false)

  // Check if user is on Pro plan or Pro trial (Pro has 10 agent limit, 75 monthly credits)
  const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
  const isStandardOrStandardTrial = user.plan === "standard" || (user.plan === "trial" && user.agentLimit === 3)
  const hasPaidPlan = isProOrProTrial || isStandardOrStandardTrial

  // Only show for paid/trial users in full view
  if (!compact && user.plan === "free") {
    return null
  }

  // Show unlimited for all users for now
  const monthlyCredits = "Unlimited"
  const remainingMonthlyCredits = "Unlimited"
  const bonusCredits = "Unlimited"
  const totalAvailable = "Unlimited"

  const handlePurchase = async (packId: PackType) => {
    try {
      setIsLoading(true)
      const { data, error } = await purchaseLeadCredits(packId)
      
      if (error) {
        toast({
          title: "Failed to start checkout",
          description: error,
          variant: "destructive",
        })
        return
      }

      if (data?.url) {
        window.location.href = data.url
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create checkout session",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Compact view for summary section (matches the design)
  if (compact) {
    const selectedPackData = CREDIT_PACKS.find(p => p.id === selectedPack)!
    const price = isProOrProTrial ? selectedPackData.proPrice : isStandardOrStandardTrial ? selectedPackData.standardPrice : 0
    
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Lead Enrichment Credits
              </CardTitle>
            </div>
            <Badge variant="outline" className="font-mono text-lg">
              {totalAvailable} credits
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasPaidPlan ? (
            <>
              {/* Credit Balance Bars */}
              <div className="flex items-center gap-6 mt-2">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Monthly:</span>
                    <span className="text-xs font-medium">{remainingMonthlyCredits}/{monthlyCredits}</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className="bg-primary rounded-full h-2 transition-all"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Bonus:</span>
                    <span className="text-xs font-medium">{bonusCredits}</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className="bg-green-500 rounded-full h-2"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
              
              {/* Pack selector */}
              <div className="grid grid-cols-3 gap-2">
                {CREDIT_PACKS.slice(0, 3).map((pack) => (
                  <Button
                    key={pack.id}
                    size="sm"
                    variant={selectedPack === pack.id ? "primary" : "outline"}
                    className="h-9"
                    onClick={() => setSelectedPack(pack.id)}
                  >
                    {pack.credits}
                  </Button>
                ))}
              </div>
              
              {/* Purchase button - disabled for now */}
              <Button
                onClick={() => {}}
                disabled={true}
                className="w-full mt-4"
                size="lg"
                variant="primary"
              >
                Coming Soon
              </Button>
              
              <p className="text-xs text-center text-muted-foreground">
                Unlimited credits available
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {user.plan === "free" 
                  ? "Upgrade to a paid plan to get lead enrichment credits"
                  : "Start a subscription to enrich leads"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              Lead Enrichment Credits
            </CardTitle>
            <CardDescription>
              Enrich leads with AI-powered insights
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-lg">
            {totalAvailable} credits
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Credit Balance Bars */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Monthly:</span>
            <span className="font-medium">{remainingMonthlyCredits}/{monthlyCredits}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="w-full bg-secondary rounded-full h-2">
                <div 
                  className="bg-primary rounded-full h-2 transition-all duration-300"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Bonus:</span>
            <span className="font-medium">{bonusCredits}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="w-full bg-secondary rounded-full h-2">
                <div 
                  className="bg-green-500 rounded-full h-2 transition-all duration-300"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Credit Pack Selector */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {CREDIT_PACKS.slice(0, 3).map((pack) => (
              <Button
                key={pack.id}
                variant={selectedPack === pack.id ? "primary" : "outline"}
                size="sm"
                onClick={() => setSelectedPack(pack.id)}
                className="h-10"
              >
                {pack.credits}
              </Button>
            ))}
          </div>
        </div>

        {/* Purchase Button */}
        <Button
          onClick={() => handlePurchase(selectedPack)}
          disabled={isLoading || !hasPaidPlan}
          className="w-full"
          size="lg"
          variant="primary"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : !hasPaidPlan ? (
            <>Upgrade to Purchase Credits</>
          ) : (
            <>
              Buy {CREDIT_PACKS.find(p => p.id === selectedPack)?.credits} for ${
                isProOrProTrial ? 
                CREDIT_PACKS.find(p => p.id === selectedPack)?.proPrice : 
                CREDIT_PACKS.find(p => p.id === selectedPack)?.standardPrice
              }
            </>
          )}
        </Button>

        {/* Footer */}
        <div className="flex items-center justify-between h-4">
          <div className="text-xs text-muted-foreground">
            Unlimited credits available
          </div>
        </div>
        
        {!hasPaidPlan && (
          <div className="text-xs text-muted-foreground">
            Upgrade to a paid plan to purchase credits
          </div>
        )}
      </CardContent>
    </Card>
  )
}