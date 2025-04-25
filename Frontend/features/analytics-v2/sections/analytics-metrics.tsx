"use client"

import { Button } from "@/components/ui/button"
import { TimeFilter, useAgentAnalytics } from "@/context/analytics-provider"
import AnalyticsBodyGraph from "@/features/analytics-v2/body/analytics-body-graph"
import { Filter } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

interface MetricItem {
  time: string;
  postsSentCount: number;
  repliesSentCount: number;
  likesSentCount: number;
  repostsSentCount: number;
  likesReceivedCount: number;
  repliesReceivedCount: number;
  repostsReceivedCount: number;
}

interface MetricsData {
  data: {
    metrics: MetricItem[];
    changePercentage: Record<string, number>;
    currentSum: Record<string, number>;
  } | null;
  error: string | null;
}

interface AnalyticsMetricsProps {
  timeFilter: TimeFilter
}

export default function AnalyticsMetrics({ timeFilter }: AnalyticsMetricsProps) {
  const { agentData } = useAgentAnalytics()
  const [metricsData, setMetricsData] = useState<MetricsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchMetrics() {
      try {
        setIsLoading(true)
        // Convert timeFilter to length for getAgentMetrics
        const lengthMap: Record<TimeFilter, number> = {
          "7day": 7 * 24, // 7 days * 24 hours
          "14day": 14 * 24, // 14 days * 24 hours
          "30day": 30 * 24, // 30 days * 24 hours
        }
        
        const response = await fetch(`/api/agent/metrics?agentId=${agentData.id}&length=${lengthMap[timeFilter]}`)
        if (!response.ok) {
          throw new Error('Failed to fetch metrics')
        }
        
        const data = await response.json()
        setMetricsData(data)
      } catch (error) {
        console.error('Error fetching metrics:', error)
      } finally {
        setIsLoading(false)
      }
    }
    
    if (agentData?.id) {
      fetchMetrics()
    }
  }, [agentData?.id, timeFilter])

  return (
    <div className="flex flex-col gap-4">
      <AnalyticsMetricsHeader />
      <AnalyticsMetricsBody timeFilter={timeFilter} metricsData={metricsData} isLoading={isLoading} />
    </div>
  )
}

function AnalyticsMetricsHeader() {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Agent traffic</h3>
      <div className="flex items-center gap-2">
        <Button variant="outline" className="shadow-none">
          <Filter className="h-4 w-4" />
          Filter
        </Button>
      </div>
    </div>
  )
}

interface AnalyticsMetricsBodyProps {
  timeFilter: TimeFilter;
  metricsData: MetricsData | null;
  isLoading: boolean;
}

function AnalyticsMetricsBody({
  timeFilter,
  metricsData,
  isLoading
}: AnalyticsMetricsBodyProps) {
  // Parse metrics data for the graph component
  const graphData = useMemo(() => {
    if (isLoading || !metricsData?.data?.metrics) {
      return [];
    }
    
    return processMetricsForGraph(metricsData.data.metrics, timeFilter);
  }, [metricsData, timeFilter, isLoading]);

  return (
    <div className="grid grid-cols-12 gap-6 pb-6">
      {isLoading ? (
        <div className="col-span-12 h-64 flex items-center justify-center">
          <p>Loading metrics...</p>
        </div>
      ) : (
        <AnalyticsBodyGraph 
          filter={timeFilter} 
          customData={graphData}
        />
      )}
    </div>
  )
}

// Function to process metrics into the format expected by the graph
function processMetricsForGraph(metrics: MetricItem[], timeFilter: TimeFilter) {
  // Metrics are ordered by desc time, so we need to reverse them
  const orderedMetrics = [...metrics].reverse();
  
  // Group metrics by day
  const metricsByDay = orderedMetrics.reduce<Record<string, { date: string; posts: number }>>((acc, metric) => {
    const date = new Date(metric.time);
    const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
    
    if (!acc[dateStr]) {
      acc[dateStr] = {
        date: dateStr,
        posts: 0
      };
    }
    
    // Sum all post-related actions
    acc[dateStr].posts += metric.postsSentCount + metric.repliesSentCount;
    
    return acc;
  }, {});
  
  // Convert to array and filter based on timeFilter
  const result = Object.values(metricsByDay);
  
  // Limit to the number of days in the timeFilter
  const daysToShow = 
    timeFilter === '7day' ? 7 : 
    timeFilter === '14day' ? 14 : 30;
  
  return result.slice(-daysToShow);
}
