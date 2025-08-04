"use client"

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { AgentInfo } from '@/types/agent'
import { useOAuthMigration } from '@/hooks/useOAuthMigration'
import { OAuthMigrationPrompt } from './oauth-migration-prompt'

interface OAuthMigrationProviderProps {
  agents: AgentInfo<{ withCredentials: true }>[] | undefined
  children: React.ReactNode
}

export function OAuthMigrationProvider({ agents, children }: OAuthMigrationProviderProps) {
  const pathname = usePathname()
  const [promptOpen, setPromptOpen] = useState(false)
  const [hasShownPrompt, setHasShownPrompt] = useState(false)
  
  const migrationInfo = useOAuthMigration(agents, pathname)

  useEffect(() => {
    // Check if we should show the prompt
    if (migrationInfo.shouldShowPrompt && !hasShownPrompt) {
      // Check local storage for user preferences
      const reminderTime = localStorage.getItem('oauth-migration-reminder')
      const dismissalTime = localStorage.getItem('oauth-migration-dismissed')
      
      const now = Date.now()
      
      // Don't show if dismissed recently (within 7 days)
      if (dismissalTime && now < parseInt(dismissalTime)) {
        return
      }
      
      // Don't show if reminded recently (within 24 hours)
      if (reminderTime && now < parseInt(reminderTime)) {
        return
      }
      
      // Show the prompt
      setPromptOpen(true)
      setHasShownPrompt(true)
    }
  }, [migrationInfo.shouldShowPrompt, hasShownPrompt])

  const handleMigrationStart = () => {
    // Clear local storage preferences since user is migrating
    localStorage.removeItem('oauth-migration-reminder')
    localStorage.removeItem('oauth-migration-dismissed')
  }

  return (
    <>
      {children}
      
      {migrationInfo.needsMigration && (
        <OAuthMigrationPrompt
          agents={migrationInfo.oldCredentialsAgents}
          open={promptOpen}
          onOpenChange={setPromptOpen}
          onMigrationStart={handleMigrationStart}
        />
      )}
    </>
  )
}