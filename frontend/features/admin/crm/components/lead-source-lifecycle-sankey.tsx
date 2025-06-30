"use client"
import React, { useMemo, useState } from "react"
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, Users, ArrowRight, Target, Zap } from "lucide-react"
import type { CRMStats } from "@/types/crm"

interface UserFlowAnalysisProps {
  stats: CRMStats
  meetingTypes?: string[]
  selectedMeetingType?: string
  onMeetingTypeChange?: (meetingType: string) => void
}

const STAGE_CONFIG = {
  'lead': { 
    color: '#3b82f6', 
    label: 'New Leads',
    icon: '👋'
  },
  'demo': { 
    color: '#8b5cf6', 
    label: 'Demo Scheduled',
    icon: '📊'
  },
  'discover': { 
    color: '#06b6d4', 
    label: 'Discovery Call',
    icon: '🔍'
  },
  'networking': { 
    color: '#ec4899', 
    label: 'Networking',
    icon: '🤝'
  },
  'customer': { 
    color: '#10b981', 
    label: 'Customer',
    icon: '✅'
  },
  'other': { 
    color: '#6b7280', 
    label: 'Other',
    icon: '📋'
  }
} as const

export const UserFlowAnalysis = React.memo(function UserFlowAnalysis({ 
  stats, 
}: UserFlowAnalysisProps) {
  const [viewMode, setViewMode] = useState<'funnel' | 'trends' | 'sources'>('funnel')

  // Process the lifecycle funnel data
  const funnelData = useMemo(() => {
    const lifecycleData = stats.contactsByLifecycleStage
    const totalContacts = Object.values(lifecycleData).reduce((sum, count) => sum + count, 0)
    
    if (totalContacts === 0) return []

    // Define the typical user journey order
    const journeyOrder = ['lead', 'discover', 'demo', 'networking', 'customer', 'other']
    
    return journeyOrder
      .filter(stage => lifecycleData[stage] > 0)
      .map((stage, index) => {
        const count = lifecycleData[stage] || 0
        const percentage = Math.round((count / totalContacts) * 100)
        const config = STAGE_CONFIG[stage as keyof typeof STAGE_CONFIG]
        
        return {
          name: config.label,
          stage,
          count,
          percentage,
          color: config.color,
          icon: config.icon,
          order: index
        }
      })
      .sort((a, b) => b.count - a.count) // Sort by volume for better visualization
  }, [stats.contactsByLifecycleStage])

  // Process lead source data
  const sourceData = useMemo(() => {
    const leadSourceData = stats.contactsByLeadSource
    const totalContacts = Object.values(leadSourceData).reduce((sum, count) => sum + count, 0)
    
    if (totalContacts === 0) return []

    return Object.entries(leadSourceData)
      .filter(([_, count]) => count > 0)
      .map(([source, count]) => ({
        name: source.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()),
        value: count,
        percentage: Math.round((count / totalContacts) * 100)
      }))
      .sort((a, b) => b.value - a.value)
  }, [stats.contactsByLeadSource])

  // Calculate conversion rates between stages
  const conversionData = useMemo(() => {
    if (funnelData.length < 2) return []
    
    return funnelData.slice(0, -1).map((stage, index) => {
      const nextStage = funnelData[index + 1]
      const conversionRate = stage.count > 0 ? Math.round((nextStage.count / stage.count) * 100) : 0
      
      return {
        from: stage.name,
        to: nextStage.name,
        rate: conversionRate,
        fromCount: stage.count,
        toCount: nextStage.count
      }
    })
  }, [funnelData])

  if (funnelData.length === 0 && sourceData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            User Flow Analysis
          </CardTitle>
          <CardDescription>
            Analyze how users move through our sales funnel and where they come from.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <Users className="h-16 w-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No User Flow Data Available</h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              Add contacts with lifecycle stages and lead sources to see user flow analysis.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          User Flow Analysis
        </CardTitle>
        <CardDescription>
          Understand how users move through your sales funnel and identify optimization opportunities
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as any)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="funnel" className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Sales Funnel
            </TabsTrigger>
            <TabsTrigger value="sources" className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Lead Sources
            </TabsTrigger>
            <TabsTrigger value="trends" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Conversions
            </TabsTrigger>
          </TabsList>

          {/* Sales Funnel View */}
          <TabsContent value="funnel" className="space-y-6">
            <div>
              {/* Funnel Visualization */}
              <div className="space-y-4">
                {funnelData.map((stage, index) => (
                  <div key={stage.stage} className="relative">
                    <div className="flex items-center gap-4">
                      {/* Stage Icon & Label */}
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="text-2xl">{stage.icon}</div>
                        <div>
                          <div className="font-medium">{stage.name}</div>
                        </div>
                      </div>
                      
                      {/* Progress Bar */}
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-muted-foreground">
                            {stage.count} contacts ({stage.percentage}%)
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-8 relative overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-3"
                            style={{ 
                              width: `${stage.percentage}%`,
                              backgroundColor: stage.color,
                              minWidth: stage.count > 0 ? '60px' : '0'
                            }}
                          >
                            <span className="text-white text-sm font-medium">
                              {stage.count}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Conversion Arrow */}
                    {index < funnelData.length - 1 && (
                      <div className="flex items-center justify-center py-2">
                        <ArrowRight className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Lead Sources View */}
          <TabsContent value="sources" className="space-y-6">
            <div>           
              <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
                {/* Pie Chart */}
                <div>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={sourceData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        label={({ name, percentage }) => `${name} (${percentage}%)`}
                      >
                        {sourceData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={`hsl(${index * 45}, 70%, 60%)`} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Conversion Trends View */}
          <TabsContent value="trends" className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4">Stage-to-Stage Conversion Rates</h3>
              
              {conversionData.length > 0 ? (
                <div className="space-y-4">
                  {conversionData.map((conversion, index) => (
                    <div key={index} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{conversion.from}</span>
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{conversion.to}</span>
                        </div>
                        <Badge 
                          variant={"secondary"}
                        >
                          {conversion.rate}% conversion
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {conversion.fromCount} → {conversion.toCount} contacts
                      </div>
                      
                      {/* Conversion rate visualization */}
                      <div className="mt-3">
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-500"
                            style={{ 
                              width: `${conversion.rate}%`,
                              backgroundColor: conversion.rate >= 50 ? '#10b981' : conversion.rate >= 25 ? '#f59e0b' : '#ef4444'
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>Not enough data to calculate conversion rates</p>
                  <p className="text-sm">Need at least 2 lifecycle stages with contacts</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Summary Stats */}
        <div className="mt-6 pt-6 border-t">
          <h4 className="font-medium mb-3">Key Insights</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-card border rounded-lg">
              <div className="text-2xl font-bold text-accent-foreground">
                {Object.values(stats.contactsByLifecycleStage).reduce((sum, count) => sum + count, 0)}
              </div>
              <div className="text-sm text-accent-foreground">Total Contacts in Funnel</div>
            </div>
            <div className="p-4 bg-card border rounded-lg">
              <div className="text-2xl font-bold text-accent-foreground">
                {Object.keys(stats.contactsByLeadSource).length}
              </div>
              <div className="text-sm text-accent-foreground">Active Lead Sources</div>
            </div>
            <div className="p-4 bg-card border rounded-lg">
              <div className="text-2xl font-bold text-accent-foreground">
                {Object.keys(stats.contactsByLifecycleStage).length}
              </div>
              <div className="text-sm text-accent-foreground">Active Lifecycle Stages</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}) 

UserFlowAnalysis.displayName = 'UserFlowAnalysis'

// Export with the old name for backward compatibility
export const LeadSourceLifecycleSankey = UserFlowAnalysis 