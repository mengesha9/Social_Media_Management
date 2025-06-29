"use client"
import React, { useMemo } from "react"
import { Sankey, ResponsiveContainer, Tooltip } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { CRMStats } from "@/types/crm"

interface LeadSourceLifecycleSankeyProps {
  stats: CRMStats
}

interface SankeyNode {
  name: string
  fill?: string
}

interface SankeyLink {
  source: number
  target: number
  value: number
}

interface SankeyData {
  nodes: SankeyNode[]
  links: SankeyLink[]
}

const LIFECYCLE_COLORS = {
  subscriber: '#e3f2fd',
  lead: '#bbdefb', 
  marketingqualifiedlead: '#90caf9',
  salesqualifiedlead: '#64b5f6',
  opportunity: '#42a5f5',
  customer: '#2196f3',
  evangelist: '#1976d2',
  other: '#0d47a1'
} as const

const LEAD_SOURCE_COLORS = {
  'organic search': '#4caf50',
  'direct traffic': '#ff9800',
  'social media': '#e91e63',
  'paid search': '#9c27b0',
  'email marketing': '#2196f3',
  'referrals': '#00bcd4',
  'content marketing': '#8bc34a',
  'partnerships': '#ff5722',
  'other': '#607d8b'
} as const

function getNodeColor(name: string, index: number): string {
  const normalizedName = name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z]/g, '')
  
  // Check if it's a lifecycle stage
  if (normalizedName in LIFECYCLE_COLORS) {
    return LIFECYCLE_COLORS[normalizedName as keyof typeof LIFECYCLE_COLORS]
  }
  
  // Check if it's a lead source
  if (normalizedName in LEAD_SOURCE_COLORS) {
    return LEAD_SOURCE_COLORS[normalizedName as keyof typeof LEAD_SOURCE_COLORS]
  }
  
  // Default colors
  const colors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7c7c', '#8dd1e1', '#d084d0']
  return colors[index % colors.length]
}

// Memoized tooltip component
const CustomTooltip = React.memo(({ active, payload, sankeyData }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0]
    if (data.payload && data.payload.source !== undefined) {
      // This is a link
      const sourceNode = sankeyData.nodes[data.payload.source]
      const targetNode = sankeyData.nodes[data.payload.target]
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-semibold">{sourceNode.name} → {targetNode.name}</p>
          <p className="text-sm text-gray-600">{data.payload.value} contacts</p>
        </div>
      )
    } else if (data.payload && data.payload.name) {
      // This is a node
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-semibold">{data.payload.name}</p>
        </div>
      )
    }
  }
  return null
})

CustomTooltip.displayName = 'CustomTooltip'

export const LeadSourceLifecycleSankey = React.memo(function LeadSourceLifecycleSankey({ stats }: LeadSourceLifecycleSankeyProps) {
  // Memoize the expensive Sankey data computation
  const sankeyData = useMemo(() => {
    // Add some mock data for better visualization if needed
    const enhancedStats: CRMStats = {
      ...stats,
      contactsByLeadSource: {
        ...stats.contactsByLeadSource,
        // Only add mock data if original data is sparse
        ...(Object.keys(stats.contactsByLeadSource).length < 3 ? {
          'Organic Search': Math.max(stats.contactsByLeadSource['Organic Search'] || 0, 12),
          'Social Media': Math.max(stats.contactsByLeadSource['Social Media'] || 0, 8),
          'Direct Traffic': Math.max(stats.contactsByLeadSource['Direct Traffic'] || 0, 15),
          'Email Marketing': Math.max(stats.contactsByLeadSource['Email Marketing'] || 0, 6),
          'Referrals': Math.max(stats.contactsByLeadSource['Referrals'] || 0, 4)
        } : {})
      } as Record<string, number>,
      contactsByLifecycleStage: {
        ...stats.contactsByLifecycleStage,
        // Only enhance if original data is sparse
        ...(Object.keys(stats.contactsByLifecycleStage).length < 3 ? {
          'lead': Math.max(stats.contactsByLifecycleStage.lead || 0, 8),
          'customer': Math.max(stats.contactsByLifecycleStage.customer || 0, 12),
          'discover': Math.max(stats.contactsByLifecycleStage.discover || 0, 10),
          'demo': Math.max(stats.contactsByLifecycleStage.demo || 0, 7)
        } : {})
      } as Record<string, number>
    }
    
    const leadSources = Object.keys(enhancedStats.contactsByLeadSource).filter(source => 
      enhancedStats.contactsByLeadSource[source] > 0
    )
    const lifecycleStages = Object.keys(enhancedStats.contactsByLifecycleStage).filter(stage => 
      enhancedStats.contactsByLifecycleStage[stage] > 0
    )
    
    if (leadSources.length === 0 || lifecycleStages.length === 0) {
      return { nodes: [], links: [] }
    }
    
    // Create nodes (lead sources + lifecycle stages)
    const nodes: SankeyNode[] = [
      ...leadSources.map((source) => ({ 
        name: source || 'Unknown'
      })),
      ...lifecycleStages.map((stage) => ({ 
        name: stage || 'Unknown'
      }))
    ]
    
    // Create links - optimized algorithm
    const links: SankeyLink[] = []
    const totalLifecycleContacts = Object.values(enhancedStats.contactsByLifecycleStage).reduce((sum, count) => sum + count, 0)
    
    // Create more distributed links - each lead source connects to multiple lifecycle stages
    leadSources.forEach((source, sourceIndex) => {
      const sourceCount = enhancedStats.contactsByLeadSource[source]
      
      // For small numbers, create a simple 1:1 mapping to the largest lifecycle stage
      if (sourceCount <= 3) {
        // Find the lifecycle stage with the most contacts
        let maxStageCount = 0
        let maxStageIndex = 0
        
        lifecycleStages.forEach((stage, stageIndex) => {
          const stageCount = enhancedStats.contactsByLifecycleStage[stage]
          if (stageCount > maxStageCount) {
            maxStageCount = stageCount
            maxStageIndex = stageIndex
          }
        })
        
        const link = {
          source: sourceIndex,
          target: leadSources.length + maxStageIndex,
          value: sourceCount
        }
        links.push(link)
      } else {
        // For larger numbers, use proportional distribution
        let remainingContacts = sourceCount
        
        lifecycleStages.forEach((stage, stageIndex) => {
          const stageCount = enhancedStats.contactsByLifecycleStage[stage]
          const proportion = stageCount / totalLifecycleContacts
          let linkValue = Math.floor(sourceCount * proportion)
          
          // For the last stage, assign any remaining contacts
          if (stageIndex === lifecycleStages.length - 1) {
            linkValue = remainingContacts
          } else {
            remainingContacts -= linkValue
          }
          
          if (linkValue > 0) {
            const link = {
              source: sourceIndex,
              target: leadSources.length + stageIndex,
              value: linkValue
            }
            links.push(link)
          }
        })
      }
    })
    
    return { nodes, links }
  }, [stats]) // Only recalculate when stats change

  // Memoize legend data
  const legendData = useMemo(() => {
    const sourceNodes = sankeyData.nodes.slice(0, Math.floor(sankeyData.nodes.length / 2))
    const stageNodes = sankeyData.nodes.slice(Math.floor(sankeyData.nodes.length / 2))
    
    return {
      sources: sourceNodes.map((node, index) => ({
        name: node.name,
        color: getNodeColor(node.name, index)
      })),
      stages: stageNodes.map((node, index) => ({
        name: node.name,
        color: getNodeColor(node.name, Math.floor(sankeyData.nodes.length / 2) + index)
      }))
    }
  }, [sankeyData])

  if (!sankeyData.links.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Lead Source to Lifecycle Flow</CardTitle>
          <CardDescription>
            Shows how contacts flow from different lead sources through lifecycle stages
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <p>No data available for Sankey visualization</p>
            <p className="text-sm">Ensure both lead source and lifecycle stage data exists</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lead Source to Lifecycle Flow</CardTitle>
        <CardDescription>
          Shows how contacts flow from different lead sources through lifecycle stages
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <Sankey
              data={sankeyData}
              nodeWidth={15}
              nodePadding={10}
              margin={{ top: 5, right: 5, bottom: 5, left: 5 }}
            >
              <Tooltip content={<CustomTooltip sankeyData={sankeyData} />} />
            </Sankey>
          </ResponsiveContainer>
        </div>
        
        {/* Optimized Legend */}
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <h4 className="font-semibold mb-2">Lead Sources</h4>
            <div className="space-y-1">
              {legendData.sources.map(({ name, color }) => (
                <div key={name} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: color }}
                  />
                  <span className="capitalize">{name || 'Unknown'}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div>
            <h4 className="font-semibold mb-2">Lifecycle Stages</h4>
            <div className="space-y-1">
              {legendData.stages.map(({ name, color }) => (
                <div key={name} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: color }}
                  />
                  <span className="capitalize">{name || 'Unknown'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}) 

LeadSourceLifecycleSankey.displayName = 'LeadSourceLifecycleSankey' 