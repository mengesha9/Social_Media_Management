"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Minus, Plus, Users, Loader2, Rocket, AlertCircle } from "lucide-react"
import { UserInfo } from "@/types/user"
import { purchaseAdditionalAgent } from "@/mutations/stripe/purchaseAdditionalAgent"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"

interface AdditionalAgentsCardProps {
  user: UserInfo
  compact?: boolean
}

export function AdditionalAgentsCard({ user, compact = false }: AdditionalAgentsCardProps) {
  const [quantity, setQuantity] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Check if user is on Pro plan or Pro trial (Pro has 10 agent limit)
  const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)

  // Only show for Pro users and Pro trial users
  if (!isProOrProTrial && !compact) {
    return null
  }

  const handlePurchase = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await purchaseAdditionalAgent(quantity)
      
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

  const monthlyPrice = 350 * quantity
  const yearlyPrice = monthlyPrice * 12
  const yearlySavings = yearlyPrice * 0.2 // 20% discount
  const currentAgents = user.concurrentAgentLimit || 1
  const maxAgents = isProOrProTrial ? 10 : user.agentLimit

  // Compact view for summary section
  if (compact) {
    return (
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <Rocket className="h-5 w-5 text-primary" />
            </div>
            <span className="text-base font-semibold">Concurrent Agents</span>
          </div>
          <Badge variant="secondary" className="text-lg px-3 py-1 font-mono">
            {currentAgents}/{maxAgents}
          </Badge>
        </div>
        
        {isProOrProTrial ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Running {currentAgents} agent{currentAgents !== 1 ? 's' : ''} concurrently
                </span>
                <span className="text-sm font-semibold text-primary">
                  $350/month each
                </span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2">
                <div 
                  className="bg-primary rounded-full h-2 transition-all"
                  style={{ width: `${(currentAgents / maxAgents) * 100}%` }}
                />
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="flex items-center border rounded-lg">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-l-lg rounded-r-none"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                
                <span className="w-14 text-center font-semibold">{quantity}</span>
                
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-r-lg rounded-l-none"
                  onClick={() => setQuantity(Math.min(10 - currentAgents, quantity + 1))}
                  disabled={quantity >= (10 - currentAgents)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              
              <Button
                size="default"
                onClick={handlePurchase}
                disabled={isLoading || quantity === 0}
                className="flex-1 h-10 font-semibold"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing
                  </>
                ) : (
                  <>Add {quantity} Agent{quantity !== 1 ? 's' : ''}</>
                )}
              </Button>
            </div>
            
            {currentAgents >= 10 && (
              <div className="flex items-center gap-1 text-xs text-amber-600">
                <AlertCircle className="h-3 w-3" />
                Maximum agents reached
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {user.plan === "standard" 
                ? "Upgrade to Pro to run multiple agents concurrently"
                : user.plan === "free"
                ? "Upgrade to a paid plan to run agents"
                : "Start a subscription to run agents"}
            </p>
            {(user.plan === "standard" || user.plan === "free") && (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => setShowUpgrade(true)}
              >
                Upgrade to Pro
              </Button>
            )}
          </div>
        )}
      </div>
    )
  }

  // Full card view
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Additional Concurrent Agents
            </CardTitle>
            <CardDescription>
              Currently running {currentAgents} agent{currentAgents !== 1 ? 's' : ''} concurrently
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-lg">
            {currentAgents}/{maxAgents}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Add more concurrent agents to run multiple AI agents simultaneously. Each additional agent is $350/month.
          </p>
        </div>

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="space-y-1">
            <p className="text-sm font-medium">Select quantity</p>
            <p className="text-xs text-muted-foreground">
              Additional concurrent agents to add
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
            >
              <Minus className="h-4 w-4" />
            </Button>
            
            <span className="w-12 text-center font-semibold">{quantity}</span>
            
            <Button
              variant="outline"
              size="icon"
              onClick={() => setQuantity(Math.min(10, quantity + 1))}
              disabled={quantity >= 10}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="rounded-lg bg-muted/50 p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span>Monthly cost:</span>
            <span className="font-semibold">${monthlyPrice}/month</span>
          </div>
          {user.billingInterval === "yearly" && (
            <div className="flex justify-between text-sm">
              <span>Yearly cost:</span>
              <div className="text-right">
                <span className="font-semibold">${yearlyPrice - yearlySavings}/year</span>
                <span className="text-xs text-green-600 block">Save ${yearlySavings}/year</span>
              </div>
            </div>
          )}
          <div className="flex justify-between text-sm pt-2 border-t">
            <span>New total concurrent agents:</span>
            <span className="font-semibold">{user.concurrentAgentLimit + quantity}</span>
          </div>
        </div>

        <Button
          onClick={handlePurchase}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>Add {quantity} Agent{quantity !== 1 ? 's' : ''} to Subscription</>
          )}
        </Button>

        <p className="text-xs text-center text-muted-foreground">
          This will add a recurring charge to your monthly subscription
        </p>
      </CardContent>
    </Card>
  )
}