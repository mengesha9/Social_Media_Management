"use client"

import { useState, useEffect, useCallback } from "react"
import { getBrigs } from "@/fetches/agent/getBrigs"
import { InferSelectModel } from "@squib/db"
import { brigsTable } from "@squib/db"

export interface RadarDataPoint {
  dimension: string
  score: number
  fullMark: 100
}

interface UseBrigsDataReturn {
  data: RadarDataPoint[] | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  latestResult: InferSelectModel<typeof brigsTable> | null
  allResults: InferSelectModel<typeof brigsTable>[]
}

// Global cache for all brigs data
let globalBrigsCache: InferSelectModel<typeof brigsTable>[] | null = null
let globalCachePromise: Promise<{ data: InferSelectModel<typeof brigsTable>[] | null; error: string | null }> | null = null

function extractScore(value: string | null): number {
  if (!value) return 0
  return parseInt(value, 10)
}

function extractDimension(value: string | null): string {
  if (!value) return ""
  const parts = value.split("% ")
  return parts.length > 1 ? parts[1] : ""
}

export function useBrigsData(characterId: string): UseBrigsDataReturn {
  const [data, setData] = useState<InferSelectModel<typeof brigsTable>[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadBrigsData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      // If we have cached data, filter it for the current characterId
      if (globalBrigsCache !== null) {
        const filteredData = globalBrigsCache.filter(brigs => brigs.characterId === characterId)
        setData(filteredData)
        setLoading(false)
        return
      }

      // If there's already a fetch in progress, wait for it
      if (globalCachePromise) {
        const result = await globalCachePromise
        if (result.error) {
          setError(result.error)
          setData([])
        } else {
          globalBrigsCache = result.data || []
          const filteredData = globalBrigsCache.filter(brig => brig.characterId === characterId)
          setData(filteredData)
        }
        setLoading(false)
        return
      }

      // Start a new fetch
      globalCachePromise = getBrigs()
      const result = await globalCachePromise
      
      if (result.error) {
        setError(result.error)
        setData([])
      } else {
        globalBrigsCache = result.data || []
        const filteredData = globalBrigsCache.filter(brig => brig.characterId === characterId)
        setData(filteredData)
      }
      
      // Clear the promise so future calls can fetch fresh data if needed
      globalCachePromise = null
    } catch (err) {
      setError("Failed to fetch MBTI data")
      setData([])
      globalCachePromise = null
    } finally {
      setLoading(false)
    }
  }, [characterId])

  const refresh = useCallback(async () => {
    globalBrigsCache = null
    globalCachePromise = null
    await loadBrigsData()
  }, [loadBrigsData])

  // Load data when component mounts or characterId changes
  useEffect(() => {
    loadBrigsData()
  }, [loadBrigsData, characterId])

  // Re-filter data when characterId changes and we have cached data
  useEffect(() => {
    if (globalBrigsCache !== null && !loading) {
      const filteredData = globalBrigsCache.filter(brigs => brigs.characterId === characterId)
      setData(filteredData)
    }
  }, [characterId, loading])

  // Get the most recent MBTI result
  const latestResult = data.length > 0 
    ? data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
    : null

  // Transform the data for the radar chart
  const radarData: RadarDataPoint[] | null = latestResult ? [
    {
      dimension: extractDimension(latestResult.energy) || "Energy",
      score: extractScore(latestResult.energy),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.mind) || "Mind",
      score: extractScore(latestResult.mind),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.nature) || "Nature",
      score: extractScore(latestResult.nature),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.tactics) || "Tactics",
      score: extractScore(latestResult.tactics),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.identity) || "Identity",
      score: extractScore(latestResult.identity),
      fullMark: 100,
    },
  ] : null

  return {
    data: radarData,
    loading,
    error,
    refresh,
    latestResult,
    allResults: data,
  }
} 