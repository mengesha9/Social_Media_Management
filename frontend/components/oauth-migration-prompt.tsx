"use client"

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import TwitterIcon from '@/components/interface/brand-icons/twitter-icon'
import { InfoIcon, ShieldCheckIcon, ArrowRightIcon } from 'lucide-react'
import { AgentInfo } from '@/types/agent'
import { toast } from '@/utils/toast'

interface OAuthMigrationPromptProps {
  agents: AgentInfo<{ withCredentials: true }>[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onMigrationStart: () => void
}

export function OAuthMigrationPrompt({
  agents,
  open,
  onOpenChange,
  onMigrationStart
}: OAuthMigrationPromptProps) {
  const [isStartingMigration, setIsStartingMigration] = useState(false)

  const handleStartMigration = async () => {
    setIsStartingMigration(true)
    
    try {
      // Call OAuth initiation with migration flag
      const response = await fetch('/api/auth/twitter/oauth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          migration: true,
          returnUrl: window.location.pathname + window.location.search
        })
      })

      if (!response.ok) {
        throw new Error('Failed to start migration')
      }

      const { authUrl } = await response.json()
      
      // Close dialog and trigger migration callback
      onOpenChange(false)
      onMigrationStart()
      
      // Redirect to Twitter OAuth
      window.location.href = authUrl
    } catch (error) {
      console.error('Migration error:', error)
      toast({
        title: "Migration Error",
        description: "Failed to start OAuth migration. Please try again.",
        variant: "destructive",
      })
      setIsStartingMigration(false)
    }
  }

  const handleRemindLater = () => {
    // Store reminder preference (expires in 24 hours)
    localStorage.setItem('oauth-migration-reminder', (Date.now() + 24 * 60 * 60 * 1000).toString())
    onOpenChange(false)
  }

  const handleDismiss = () => {
    // Store dismissal preference (expires in 7 days)
    localStorage.setItem('oauth-migration-dismissed', (Date.now() + 7 * 24 * 60 * 60 * 1000).toString())
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <TwitterIcon className="h-5 w-5" />
              <ShieldCheckIcon className="h-5 w-5 text-green-600" />
            </div>
            Upgrade to OAuth 2.0
          </DialogTitle>
          <DialogDescription>
            Secure your Twitter agents with modern OAuth authentication
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Alert>
            <InfoIcon className="h-4 w-4" />
            <AlertDescription>
              <strong>Important:</strong> We've upgraded to OAuth 2.0 for improved security and stability. This one-time migration will seamlessly upgrade your agents to use secure, token-based authentication instead of passwords.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <h4 className="text-sm font-medium">Affected Agents:</h4>
            <div className="flex flex-wrap gap-2">
              {agents.map(agent => (
                <Badge key={agent.id} variant="secondary" className="text-xs">
                  {agent.name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-medium">Why upgrade to OAuth 2.0?</h4>
            <div className="space-y-3 text-sm">
              <div className="flex gap-3">
                <ShieldCheckIcon className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="font-medium text-foreground">Enhanced Security</div>
                  <div className="text-muted-foreground">No passwords stored - uses secure tokens that expire automatically</div>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="h-4 w-4 bg-blue-100 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                  <div className="h-2 w-2 bg-blue-600 rounded-full"></div>
                </div>
                <div>
                  <div className="font-medium text-foreground">Better Reliability</div>
                  <div className="text-muted-foreground">Automatic token refresh prevents authentication failures</div>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="h-4 w-4 bg-purple-100 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                  <div className="h-2 w-2 bg-purple-600 rounded-full"></div>
                </div>
                <div>
                  <div className="font-medium text-foreground">Twitter Official Standard</div>
                  <div className="text-muted-foreground">Uses Twitter's recommended authentication method</div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Button 
              onClick={handleStartMigration}
              disabled={isStartingMigration}
              className="w-full"
            >
              {isStartingMigration ? (
                "Starting Migration..."
              ) : (
                <>
                  Migrate Now
                  <ArrowRightIcon className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
            
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={handleRemindLater}
                className="flex-1"
                size="sm"
              >
                Remind Later
              </Button>
              <Button 
                variant="ghost" 
                onClick={handleDismiss}
                className="flex-1"
                size="sm"
              >
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}