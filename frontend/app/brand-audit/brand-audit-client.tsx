/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging */
"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TrendingUp, MessageSquare, Users, Target, Link as LinkIcon, Zap, ChevronLeft } from "lucide-react"
import Link from "next/link"
import SquibIcon from "@/components/interface/squib-icon"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { motion, AnimatePresence } from "framer-motion"

type Platform = "linkedin" | "twitter"
type Status = "pending" | "scraping" | "analyzing" | "completed" | "failed"

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
interface AnalysisResults {
  voiceConsistency: {
    score: number
    details: string
    examples: string[]
    keyExamples?: {
      title: string
      description: string
    }[]
  }
  contentMixCadence: {
    score: number
    details: string
    thoughtLeadershipRatio: number
    promoRatio: number
    postingFrequency: number
  }
  engagementQuality: {
    score: number
    details: string
    meaningfulCommentsRatio: number
    avgCommentDepth: number
    replyLatency: number
  }
  audienceGrowth: {
    score: number
    details: string
    growthVelocity: number
    benchmark: number
  }
  conversationOwnership: {
    score: number
    details: string
    shareOfVoice: number
    targetKeywords: string[]
  }
  leadCapturePath: {
    score: number
    details: string
    ctaPresence: boolean
    ctaTypes: string[]
  }
  overallScore: number
  summary: string
  recommendations: string[]
  highlevelSummary: string
  summaryReport: {
    analysis: string
    strengths: string[]
    improvements: string[]
    actionItems: string[]
  }
}

interface AuditResponse {
  id: string
  platform: Platform
  profileUrl: string
  status: Status
  error?: string
  analysisResults?: AnalysisResults
}

const getStatusMessage = (status: Status): string => {
  switch (status) {
    case "pending":
      return "Initializing audit..."
    case "scraping":
      return "Gathering your profile data..."
    case "analyzing":
      return "Analyzing your brand performance..."
    case "completed":
      return "Analysis complete!"
    case "failed":
      return "Analysis failed"
    default:
      return "Processing..."
  }
}

const getScoreColor = (score: number): string => {
  if (score >= 80) return "text-green-600"
  if (score >= 60) return "text-yellow-600"
  return "text-red-600"
}

const getScoreBgColor = (score: number): string => {
  if (score >= 80) return "bg-green-50"
  if (score >= 60) return "bg-yellow-50"
  return "bg-red-50"
}

export default function BrandAuditClient() {
  const [platform, setPlatform] = useState<Platform | null>(null)
  const [profileUrl, setProfileUrl] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [auditId, setAuditId] = useState<string | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  const [results, setResults] = useState<AnalysisResults | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState(0)
  const [showIntro, setShowIntro] = useState(true)
  const [introStep, setIntroStep] = useState<'platform' | 'url' | 'email' | 'complete'>('platform')
  const containerRef = useRef<HTMLDivElement>(null)
  const [currentSection, setCurrentSection] = useState(0)
  const isScrolling = useRef(false)
  const [showDelayedMessage, setShowDelayedMessage] = useState(false)
  const lastScrollTime = useRef(0)
  const scrollAccumulator = useRef(0)
  
  // Debug current step
  useEffect(() => {
    console.log('Current step:', currentStep)
  }, [currentStep])

  const startAudit = async () => {
    if (!platform) {
      setError('Please select a platform')
      return
    }
    
    // Validate URL format
    if (platform === 'linkedin') {
      const linkedinPattern = /^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9-]+\/?$/
      if (!linkedinPattern.test(profileUrl)) {
        setError('Please enter a valid LinkedIn profile URL (e.g., https://www.linkedin.com/in/yourname/)')
        return
      }
    }
    
    if (platform === 'twitter') {
      const twitterPattern = /^https:\/\/(www\.)?(twitter\.com|x\.com)\/[a-zA-Z0-9_]+\/?$/
      if (!twitterPattern.test(profileUrl)) {
        setError('Please enter a valid Twitter/X profile URL (e.g., https://x.com/yourhandle)')
        return
      }
    }
    
    setLoading(true)
    setError(null)
    setStatus("pending")
    setProgress(10)

    try {
      const response = await fetch("/api/brand-audit/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, profileUrl, email }),
      })

      const data = await response.json()
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to start audit")
      }

      setAuditId(data.auditId)
      pollStatus(data.auditId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
      setLoading(false)
      setStatus(null)
      setProgress(0)
    }
  }

  const pollStatus = async (jobId: string) => {
    let pollCount = 0
    const maxPolls = 90 // 3 minutes max (90 * 2 seconds)
    
    const pollInterval = setInterval(async () => {
      pollCount++
      
      if (pollCount > maxPolls) {
        clearInterval(pollInterval)
        setError("Analysis is taking longer than expected. Please try again.")
        setLoading(false)
        return
      }
      
      try {
        const response = await fetch(`/api/brand-audit/status/${jobId}`)
        const data: AuditResponse = await response.json()

        setStatus(data.status)

        // Update progress based on status
        if (data.status === "scraping") setProgress(40)
        else if (data.status === "analyzing") setProgress(70)
        else if (data.status === "completed") setProgress(100)

        if (data.status === "completed") {
          clearInterval(pollInterval)
          setResults(data.analysisResults!)
          setLoading(false)
        } else if (data.status === "failed") {
          clearInterval(pollInterval)
          setError(data.error || "Analysis failed")
          setLoading(false)
        }
      } catch (err) {
        clearInterval(pollInterval)
        setError("Failed to check status")
        setLoading(false)
      }
    }, 2000)
  }

  const trackCTA = async () => {
    if (auditId) {
      try {
        await fetch(`/api/brand-audit/track-cta/${auditId}`, { method: "POST" })
      } catch (error) {
        console.error("Failed to track CTA click:", error)
      }
    }
  }

  const getFactorIcon = (factor: string) => {
    switch (factor) {
      case "voice": return <MessageSquare className="w-5 h-5" />
      case "content": return <TrendingUp className="w-5 h-5" />
      case "engagement": return <Users className="w-5 h-5" />
      case "growth": return <TrendingUp className="w-5 h-5" />
      case "conversation": return <Target className="w-5 h-5" />
      case "lead": return <LinkIcon className="w-5 h-5" />
      default: return <Zap className="w-5 h-5" />
    }
  }


  // Start intro animation
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowIntro(false)
    }, 800) // Faster animation
    return () => clearTimeout(timer)
  }, [])


  // Hide navigation for this page
  useEffect(() => {
    const style = document.createElement('style')
    style.innerHTML = `header { display: none !important; }`
    document.head.appendChild(style)
    
    return () => {
      document.head.removeChild(style)
    }
  }, [])

  // Show delayed message after 20 seconds of loading
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null
    
    if (loading) {
      timer = setTimeout(() => {
        setShowDelayedMessage(true)
      }, 10000) // 10 seconds
    } else {
      setShowDelayedMessage(false)
    }
    
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [loading])

  // Scroll to results when they're available
  useEffect(() => {
    if (results && containerRef.current) {
      // Set to first section
      setCurrentSection(1)
      isScrolling.current = true
      containerRef.current?.scrollTo({
        top: window.innerHeight,
        behavior: 'smooth'
      })
      setTimeout(() => {
        isScrolling.current = false
      }, 1000)
    }
  }, [results])

  // Handle wheel events for snap scrolling
  useEffect(() => {
    if (!results || !containerRef.current) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      
      if (isScrolling.current) return

      const now = Date.now()
      const timeSinceLastScroll = now - lastScrollTime.current
      
      // If not enough time has passed since last scroll, ignore this event
      if (timeSinceLastScroll < 500) {
        return
      }
      
      // Reset accumulator if enough time has passed
      if (timeSinceLastScroll > 500) {
        scrollAccumulator.current = 0
      }
      
      // Accumulate scroll deltas
      scrollAccumulator.current += Math.abs(e.deltaY)
      
      // Only trigger section change if accumulated enough scroll
      if (scrollAccumulator.current < 30) {
        return
      }

      const sections = 6 // Total number of sections (intro, brand performance, content mix, voice, summary, cta)
      const deltaY = e.deltaY

      if (deltaY > 0 && currentSection < sections - 1) {
        // Scroll down
        isScrolling.current = true
        setCurrentSection(prev => prev + 1)
        scrollAccumulator.current = 0
        lastScrollTime.current = now
        // Extend the blocking time to prevent multiple scrolls
        setTimeout(() => {
          isScrolling.current = false
        }, 800)
      } else if (deltaY < 0 && currentSection > 0) {
        // Scroll up
        isScrolling.current = true
        setCurrentSection(prev => prev - 1)
        scrollAccumulator.current = 0
        lastScrollTime.current = now
        // Extend the blocking time to prevent multiple scrolls
        setTimeout(() => {
          isScrolling.current = false
        }, 800)
      }
    }

    const container = containerRef.current
    container.addEventListener('wheel', handleWheel, { passive: false })

    return () => {
      container.removeEventListener('wheel', handleWheel)
    }
  }, [results, currentSection])

  // Scroll to current section
  useEffect(() => {
    if (!results || !containerRef.current) return

    const scrollPosition = currentSection * window.innerHeight
    containerRef.current.scrollTo({
      top: scrollPosition,
      behavior: 'smooth'
    })

    // Reset scrolling flag after animation
    setTimeout(() => {
      isScrolling.current = false
    }, 800)
  }, [currentSection, results])

  // Render results if available
  if (results) {
    return (
      <div ref={containerRef} className="h-screen overflow-hidden bg-gray-50 relative">
        {/* Navigation dots - skip first section (0) */}
        <div className="fixed right-4 sm:right-8 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center space-y-3 sm:space-y-4">
          {[1, 2, 3, 4, 5].map((section) => (
            <button
              key={section}
              onClick={() => {
                if (!isScrolling.current) {
                  isScrolling.current = true
                  setCurrentSection(section)
                }
              }}
              className={`w-2 h-2 sm:w-2 sm:h-2 rounded-full transition-all duration-300 ${
                currentSection === section
                  ? 'bg-purple-600 scale-125 sm:scale-150'
                  : 'bg-gray-300 hover:bg-gray-500'
              }`}
              aria-label={`Go to section ${section}`}
            />
          ))}
        </div>
        
        {/* Keep the intro screen above */}
        <div className="h-screen bg-black relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-[98%] h-[98%] rounded-3xl">
              <div className="relative w-full h-full bg-black/90 rounded-3xl overflow-hidden backdrop-blur-sm">
                <div className="absolute inset-0 opacity-10">
                  <div className="w-full h-full" style={{
                    backgroundImage: `
                      linear-gradient(to right, #374151 1px, transparent 1px),
                      linear-gradient(to bottom, #374151 1px, transparent 1px)
                    `,
                    backgroundSize: '40px 40px'
                  }} />
                </div>
                <div className="absolute bottom-0 left-0 right-0 h-[40%]">
                  <div className="absolute bottom-0 left-0 right-0 h-full bg-gradient-to-t from-purple-600/50 via-purple-500/20 to-transparent" />
                </div>
                <div className="absolute top-8 left-8 flex items-center gap-2">
                  <Link href="/">
                    <SquibIcon className="w-22 h-11" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Results section - First View */}
        <div className="min-h-screen bg-gray-50 flex items-center">
          <div className="container mx-auto px-4 sm:px-8 lg:px-16">

          {/* Header */}
          <div className="mb-8 sm:mb-12 lg:mb-16">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-gray-900 mb-2 sm:mb-4">Brand Performance</h1>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-gray-900">Analysis</h2>
          </div>
          
          {/* Main content grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-start">
            {/* Left column - Summary text */}
            <div className="order-2 lg:order-1">
              <p className="text-gray-600 text-base sm:text-lg leading-relaxed mb-4 sm:mb-8">
                {results.highlevelSummary}
              </p>
              <p className="text-xs sm:text-sm text-gray-500">
                "We are dedicated to improving our skills and resources to grow innovation and support our customers' success."
              </p>
            </div>
            
            {/* Right column - Score and metrics */}
            <div className="space-y-6 sm:space-y-8 order-1 lg:order-2">
              {/* Overall Score Display */}
              <div className="flex justify-between items-start">
                <div className="text-gray-400 text-lg sm:text-xl">2025</div>
                <div className="text-right">
                  <div className="text-6xl sm:text-7xl lg:text-8xl font-light text-gray-900">{results.overallScore}</div>
                  <div className="text-lg sm:text-xl text-gray-500 mt-1 sm:mt-2">Overall Score</div>
                </div>
              </div>
              
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-6">
                <motion.div 
                  className="bg-purple-600 rounded-xl sm:rounded-2xl p-4 sm:p-5 lg:p-6 text-white relative overflow-hidden"
                  whileHover={{ scale: 1.02 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white/80 text-xs sm:text-sm lg:text-base">Voice Consistency</span>
                      <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-white/60" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium">{results.voiceConsistency.score}</div>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 bg-white/10 rounded-full" />
                </motion.div>
                
                <motion.div 
                  className="bg-purple-500 rounded-xl sm:rounded-2xl p-4 sm:p-5 lg:p-6 text-white relative overflow-hidden"
                  whileHover={{ scale: 1.02 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white/80 text-xs sm:text-sm lg:text-base">Content Mix</span>
                      <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-white/60" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium">{results.contentMixCadence.score}</div>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 bg-white/10 rounded-full" />
                </motion.div>
                
                <motion.div 
                  className="bg-purple-600 rounded-xl sm:rounded-2xl p-4 sm:p-5 lg:p-6 text-white relative overflow-hidden"
                  whileHover={{ scale: 1.02 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white/80 text-xs sm:text-sm lg:text-base">Engagement</span>
                      <Users className="w-4 h-4 sm:w-5 sm:h-5 text-white/60" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium">{results.engagementQuality.score}</div>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 bg-white/10 rounded-full" />
                </motion.div>
                
                <motion.div 
                  className="bg-purple-500 rounded-xl sm:rounded-2xl p-4 sm:p-5 lg:p-6 text-white relative overflow-hidden"
                  whileHover={{ scale: 1.02 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white/80 text-xs sm:text-sm lg:text-base">Audience Velocity</span>
                      <Target className="w-4 h-4 sm:w-5 sm:h-5 text-white/60" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium">{results.audienceGrowth.score}</div>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 bg-white/10 rounded-full" />
                </motion.div>
              </div>
            </div>
          </div>

        </div>
        </div>
        
        {/* Detailed sections - shown on scroll */}
        <div className="min-h-screen bg-gray-50">
          {/* Content Mix & Cadence Section - Full Screen */}
          <div className="min-h-screen flex items-center">
            <div className="container mx-auto px-4 sm:px-8 lg:px-16">
              {/* Title and Description */}
              <div className="mb-8 sm:mb-12 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 sm:gap-8">
                <div>
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-gray-900 mb-2 sm:mb-4">Content Mix &</h1>
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-gray-900">Cadence</h2>
                </div>
                <p className="text-gray-600 text-sm sm:text-base leading-snug sm:max-w-md sm:text-right mt-4 sm:mt-0">
                  {results.contentMixCadence.details}
                </p>
              </div>
              
              {/* Full Width Metrics Container */}
              <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 lg:p-16 shadow-sm">
                {/* Metrics Circles Centered */}
                <div className="flex justify-center items-start">
                  <div className="flex flex-wrap justify-center gap-8 sm:gap-16 md:gap-32 lg:gap-64">
                    <div className="flex flex-col items-center">
                      <div className="text-xs sm:text-sm text-gray-400 uppercase tracking-wide mb-4 sm:mb-8 h-5">Analysis A</div>
                      <div className="flex items-center justify-center h-32 sm:h-36 lg:h-44">
                        <div className="relative w-32 h-32 sm:w-36 sm:h-36 lg:w-44 lg:h-44 group">
                          <div className="absolute inset-0 bg-purple-600 rounded-full flex items-center justify-center cursor-pointer">
                            <span className="text-white text-xl sm:text-2xl lg:text-3xl font-medium">{Math.round(results.contentMixCadence.thoughtLeadershipRatio * 100)}%</span>
                          </div>
                          {/* Tooltip */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
                            <div className="bg-gray-900 text-white text-sm rounded-lg px-4 py-2 whitespace-nowrap">
                              {Math.round(results.contentMixCadence.thoughtLeadershipRatio * 100)}% of your posts are thought leadership content
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                                <div className="border-4 border-transparent border-t-gray-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 sm:mt-6 text-center">
                        <div className="text-sm sm:text-base lg:text-lg text-gray-700 font-medium">Thought<br/>Leadership</div>
                        <div className="text-xs sm:text-sm text-gray-500 mt-1">of posts</div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-center">
                      <div className="text-xs sm:text-sm text-gray-400 uppercase tracking-wide mb-4 sm:mb-8 h-5">Analysis B</div>
                      <div className="flex items-center justify-center h-32 sm:h-36 lg:h-44">
                        <div className="relative w-28 h-28 sm:w-32 sm:h-32 lg:w-36 lg:h-36 group">
                          <div className="absolute inset-0 bg-gray-200 rounded-full flex items-center justify-center cursor-pointer">
                            <span className="text-gray-600 text-lg sm:text-xl lg:text-2xl font-medium">{Math.round(results.contentMixCadence.promoRatio * 100)}%</span>
                          </div>
                          {/* Tooltip */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
                            <div className="bg-gray-900 text-white text-sm rounded-lg px-4 py-2 whitespace-nowrap">
                              {Math.round(results.contentMixCadence.promoRatio * 100)}% of your posts are promotional content
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                                <div className="border-4 border-transparent border-t-gray-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 sm:mt-6 text-center">
                        <div className="text-sm sm:text-base lg:text-lg text-gray-700 font-medium">Promotional</div>
                        <div className="text-xs sm:text-sm text-gray-500 mt-1">of posts</div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-center">
                      <div className="text-xs sm:text-sm text-gray-400 uppercase tracking-wide mb-4 sm:mb-8 h-5">Analysis C</div>
                      <div className="flex items-center justify-center h-32 sm:h-36 lg:h-44">
                        <div className="relative w-24 h-24 sm:w-26 sm:h-26 lg:w-28 lg:h-28 group">
                          <div className="absolute inset-0 bg-gray-100 rounded-full flex items-center justify-center cursor-pointer">
                            <span className="text-gray-500 text-base sm:text-lg lg:text-xl font-medium">{results.contentMixCadence.postingFrequency}</span>
                          </div>
                          {/* Tooltip */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
                            <div className="bg-gray-900 text-white text-sm rounded-lg px-6 py-3 text-center min-w-[250px]">
                              You post {results.contentMixCadence.postingFrequency} times per week
                              <br/>
                              <span className="text-xs text-gray-400">Recommended: 3-5 posts/week</span>
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                                <div className="border-4 border-transparent border-t-gray-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 sm:mt-6 text-center">
                        <div className="text-sm sm:text-base lg:text-lg text-gray-700 font-medium">Posts/Week</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Overall Score Below Container */}
              <div className="mt-6 sm:mt-8 text-center sm:text-right">
                <div className="inline-flex items-end gap-2 sm:gap-3">
                  <div className="text-xs sm:text-sm text-gray-500 uppercase tracking-wide pb-1 sm:pb-2">Overall Score</div>
                  <div className="text-5xl sm:text-6xl lg:text-7xl font-medium text-purple-600 leading-none">{results.contentMixCadence.score}</div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Voice Consistency Section - Full Screen Dark */}
          <div className="min-h-screen bg-black flex items-center">
            <div className="container mx-auto px-4 sm:px-8 lg:px-16 py-8 sm:py-0">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-12 lg:gap-16 items-center">
                {/* Left side - Title and Description */}
                <div>
                  <h2 className="text-[10px] sm:text-xs lg:text-sm text-gray-400 uppercase tracking-widest mb-3 sm:mb-4">VOICE CONSISTENCY</h2>
                  <div className="mb-4 sm:mb-8 lg:mb-12">
                    <p className="text-base sm:text-2xl lg:text-3xl text-white font-normal leading-snug sm:leading-relaxed">
                      "{results.voiceConsistency.details}"
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl sm:text-6xl lg:text-7xl font-medium text-purple-600">{results.voiceConsistency.score}</span>
                    <span className="text-sm sm:text-base lg:text-lg text-gray-400 font-normal">Score</span>
                  </div>
                </div>
                
                {/* Right side - Examples Visualization */}
                <div className="relative mt-6 lg:mt-0">
                  {results.voiceConsistency.keyExamples && results.voiceConsistency.keyExamples.length > 0 ? (
                    <div className="space-y-2 sm:space-y-3 lg:space-y-5">
                      {results.voiceConsistency.keyExamples.slice(0, 3).map((example, i) => {
                        const labels = ['Primary', 'Secondary', 'Supporting'];
                        const widths = ['w-full', 'w-4/5', 'w-3/5'];
                        
                        return (
                          <div key={i} className={`${widths[i]} bg-purple-600 rounded-lg p-3 sm:p-4 lg:p-6 transition-all duration-300 hover:scale-105`}>
                            <h3 className="text-sm sm:text-lg lg:text-2xl font-semibold text-white mb-1.5 sm:mb-2 lg:mb-3">
                              {labels[i]}: {example.title}
                            </h3>
                            <p className="text-white/90 text-xs sm:text-sm lg:text-base leading-snug sm:leading-relaxed">
                              {example.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : results.voiceConsistency.examples.length > 0 && (
                    <div className="space-y-2 sm:space-y-3 lg:space-y-5">
                      {results.voiceConsistency.examples.slice(0, 3).map((example, i) => {
                        const labels = ['Primary', 'Secondary', 'Supporting'];
                        const widths = ['w-full', 'w-4/5', 'w-3/5'];
                        
                        return (
                          <div key={i} className={`${widths[i]} bg-purple-600 rounded-lg p-3 sm:p-4 lg:p-6 transition-all duration-300 hover:scale-105`}>
                            <h3 className="text-sm sm:text-lg lg:text-2xl font-semibold text-white mb-1.5 sm:mb-2 lg:mb-3">
                              {labels[i]}
                            </h3>
                            <p className="text-white/90 text-xs sm:text-sm lg:text-base leading-snug sm:leading-relaxed">
                              {example}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Summary & Takeaways Section - Full Screen */}
          <div className="min-h-screen bg-gray-50 relative overflow-hidden">
            <div className="container mx-auto px-4 sm:px-8 lg:px-16 h-screen flex flex-col">
              {/* Header */}
              <div className="pt-12 sm:pt-16 lg:pt-20 flex flex-col sm:flex-row sm:justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-medium text-gray-900">Summary &</h2>
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-medium text-gray-900">Takeaways</h2>
                </div>
                <div className="sm:max-w-md sm:text-right">
                  <p className="text-gray-600 text-xs sm:text-sm leading-relaxed">
                    {results.summaryReport.analysis}
                  </p>
                </div>
              </div>
              
              {/* Main Content Area */}
              <div className="flex-1 relative flex items-center justify-center">
                {/* Radial Gradient Circles */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="relative">
                    {/* Outermost circle */}
                    <div className="absolute inset-0 w-[800px] h-[800px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-50/40"></div>
                    </div>
                    {/* Outer circle */}
                    <div className="absolute inset-0 w-[650px] h-[650px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-100/40"></div>
                    </div>
                    {/* Middle-outer circle */}
                    <div className="absolute inset-0 w-[500px] h-[500px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-200/50"></div>
                    </div>
                    {/* Middle circle */}
                    <div className="absolute inset-0 w-[350px] h-[350px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-300/60"></div>
                    </div>
                    {/* Inner circle */}
                    <div className="absolute inset-0 w-[200px] h-[200px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-400/70"></div>
                    </div>
                    {/* Center circle */}
                    <div className="absolute inset-0 w-[80px] h-[80px] -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
                      <div className="w-full h-full rounded-full bg-purple-600"></div>
                    </div>
                  </div>
                </div>
                
                {/* Floating Pills */}
                <div className="relative z-10 scale-[0.6] sm:scale-75 md:scale-90 lg:scale-100">
                  {/* Engagement Quality - Top Left */}
                  <div className="absolute -top-40 sm:-top-48 lg:-top-52 -left-56 sm:-left-64 lg:-left-72">
                    <div className="bg-white rounded-full px-4 sm:px-5 lg:px-6 py-2 shadow-md flex items-center justify-between hover:shadow-lg transition-shadow min-w-[240px] sm:min-w-[260px] lg:min-w-[280px] group relative">
                      <span className="text-gray-700 text-sm sm:text-sm lg:text-base font-medium">Engagement Quality</span>
                      <span className="bg-purple-600 text-white rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs sm:text-sm font-bold">
                        {results.engagementQuality.score}
                      </span>
                      {/* Tooltip */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-20">
                        <div className="bg-gray-900 text-white text-sm rounded-lg px-4 py-2 whitespace-nowrap">
                          Measures the depth and quality of interactions on your posts
                          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                            <div className="border-4 border-transparent border-t-gray-900"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Lead Capture Path - Bottom Left */}
                  <div className="absolute -bottom-20 sm:-bottom-24 lg:-bottom-28 -left-72 sm:-left-80 lg:-left-96">
                    <div className="bg-white rounded-full px-4 sm:px-5 lg:px-6 py-2 shadow-md flex items-center justify-between hover:shadow-lg transition-shadow min-w-[220px] sm:min-w-[240px] lg:min-w-[260px] group relative">
                      <span className="text-gray-700 text-sm sm:text-sm lg:text-base font-medium">Lead Capture Path</span>
                      <span className="bg-purple-600 text-white rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs sm:text-sm font-bold">
                        {results.leadCapturePath.score}
                      </span>
                      {/* Tooltip */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-20">
                        <div className="bg-gray-900 text-white text-sm rounded-lg px-4 py-2 whitespace-nowrap">
                          How effectively you guide followers to become leads or customers
                          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                            <div className="border-4 border-transparent border-t-gray-900"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Conversation Ownership - Right */}
                  <div className="absolute top-0 -right-80 sm:-right-90 lg:-right-100">
                    <div className="bg-white rounded-full px-4 sm:px-5 lg:px-6 py-2 shadow-md flex items-center justify-between hover:shadow-lg transition-shadow min-w-[260px] sm:min-w-[280px] lg:min-w-[300px] group relative">
                      <span className="text-gray-700 text-sm sm:text-sm lg:text-base font-medium">Conversation Ownership</span>
                      <span className="bg-purple-600 text-white rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs sm:text-sm font-bold">
                        {results.conversationOwnership.score}
                      </span>
                      {/* Tooltip */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-20">
                        <div className="bg-gray-900 text-white text-sm rounded-lg px-4 py-2 whitespace-nowrap">
                          Your dominance in key industry conversations and topics
                          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                            <div className="border-4 border-transparent border-t-gray-900"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Key Recommendations at bottom */}
              <div className="pb-12 sm:pb-16 lg:pb-20 mt-16 sm:mt-24 lg:mt-32">
                <h3 className="text-xl sm:text-2xl font-medium text-gray-900 mb-4 sm:mb-6">Key Insights</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
                  <div className="bg-white rounded-lg p-4 sm:p-5 lg:p-6 shadow-sm">
                    <p className="text-gray-700 text-sm sm:text-base">{results.engagementQuality.details}</p>
                  </div>
                  <div className="bg-white rounded-lg p-4 sm:p-5 lg:p-6 shadow-sm">
                    <p className="text-gray-700 text-sm sm:text-base">{results.leadCapturePath.details}</p>
                  </div>
                  <div className="bg-white rounded-lg p-4 sm:p-5 lg:p-6 shadow-sm">
                    <p className="text-gray-700 text-sm sm:text-base">{results.conversationOwnership.details}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          
          {/* Final CTA Section */}
          <div className="min-h-screen bg-black flex items-center justify-center relative overflow-hidden">
            {/* Top glowing half circle */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[95%]">
              <div className="w-full h-[600px] bg-gradient-to-b from-purple-600/40 via-purple-500/20 to-transparent rounded-b-full blur-3xl"></div>
            </div>
            
            {/* Bottom dark half circle */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-[95%]">
              <div className="w-full h-[600px] bg-gradient-to-t from-black via-gray-900/50 to-transparent rounded-t-full"></div>
            </div>
            
            {/* Content */}
            <div className="text-center max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-medium text-white mb-4 sm:mb-6">Ready to Amplify Your Brand?</h2>
              <p className="text-base sm:text-lg lg:text-xl text-gray-400 mb-8 sm:mb-10 lg:mb-12">
                Get personalized strategies to boost your social media presence and thought leadership.
              </p>
              <div className="flex gap-4 justify-center">
                <Link href="/accounts/sign-in">
                  <Button
                    variant="ghost"
                    className="text-gray-300 hover:text-white text-sm transition-colors"
                  >
                    Sign in
                  </Button>
                </Link>
                <Link href="/contact">
                  <Button
                    onClick={trackCTA}
                    variant="outline"
                    className="!bg-white !text-black !border-white hover:!bg-gray-100"
                  >
                    Contact sales
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Render loading state
  if (loading) {
    return (
      <div className="h-screen overflow-hidden bg-black relative">
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          {/* Container with same gradient background */}
          <div className="relative w-[98%] h-[98%] rounded-3xl">
            {/* Inner content container with grid background */}
            <div className="relative w-full h-full bg-black/90 rounded-3xl overflow-hidden backdrop-blur-sm">
              {/* Grid background pattern */}
              <div className="absolute inset-0 opacity-10">
                <div className="w-full h-full" style={{
                  backgroundImage: `
                    linear-gradient(to right, #374151 1px, transparent 1px),
                    linear-gradient(to bottom, #374151 1px, transparent 1px)
                  `,
                  backgroundSize: '40px 40px'
                }} />
              </div>
              
              {/* Purple gradient at bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-[40%]">
                <div className="absolute bottom-0 left-0 right-0 h-full bg-gradient-to-t from-purple-600/50 via-purple-500/20 to-transparent" />
              </div>
              
              {/* Logo at top */}
              <div className="absolute top-8 left-8 flex items-center gap-2">
                <Link href="/">
                  <SquibIcon className="w-22 h-11" />
                </Link>
              </div>
              
              {/* Loading content */}
              <div className="relative z-10 flex flex-col items-center justify-center h-full">
                <AnimatedLogoOutline className="w-24 h-24 sm:w-32 sm:h-32 mb-6 sm:mb-8" strokeWidth="16px" />
                
                {/* Status message with fixed height container */}
                <div className="min-h-[36px] mb-4 flex items-center">
                  <p className="text-lg sm:text-xl lg:text-2xl font-medium text-white text-center">{getStatusMessage(status!)}</p>
                </div>
                
                {/* Animated dots */}
                <div className="flex gap-2">
                  <motion.div
                    className="w-2 h-2 bg-white rounded-full"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.4, delay: 0 }}
                  />
                  <motion.div
                    className="w-2 h-2 bg-white rounded-full"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.4, delay: 0.2 }}
                  />
                  <motion.div
                    className="w-2 h-2 bg-white rounded-full"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.4, delay: 0.4 }}
                  />
                </div>
                
                {/* Delayed message with fixed height container */}
                <div className="h-[60px] mt-8 flex items-center">
                  <AnimatePresence>
                    {showDelayedMessage && (
                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="text-sm text-gray-400 text-center"
                      >
                        This will only take a few more moments
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="h-screen overflow-hidden bg-black relative">
      <AnimatePresence>
        {/* Step 0: Intro */}
        {currentStep === 0 && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -100 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="absolute inset-0 flex items-center justify-center bg-black"
          >
            {/* Container without visible border */}
            <div className="relative w-[98%] h-[98%] rounded-3xl">
              {/* Inner content container with grid background */}
              <div className="relative w-full h-full bg-black/90 rounded-3xl overflow-hidden backdrop-blur-sm">
                {/* Grid background pattern */}
                <div className="absolute inset-0 opacity-10">
                  <div className="w-full h-full" style={{
                    backgroundImage: `
                      linear-gradient(to right, #374151 1px, transparent 1px),
                      linear-gradient(to bottom, #374151 1px, transparent 1px)
                    `,
                    backgroundSize: '40px 40px'
                  }} />
                </div>
                
                {/* Purple gradient at bottom */}
                <div className="absolute bottom-0 left-0 right-0 h-[40%]">
                  {/* Purple gradient glow */}
                  <div className="absolute bottom-0 left-0 right-0 h-full bg-gradient-to-t from-purple-600/50 via-purple-500/20 to-transparent" />
                  
                </div>
                
                {/* Main content */}
                <div className="relative z-10 flex flex-col items-center justify-center h-full px-8">
                  {/* Logo at top */}
                  <div className="absolute top-8 left-8 flex items-center gap-2">
                    <Link href="/">
                      <SquibIcon className="w-22 h-11" />
                    </Link>
                  </div>
                  
                  <AnimatePresence>
                    {!showIntro && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                        className="text-center"
                      >
                        <h1 className="text-5xl font-medium sm:text-7xl sm:font-normal text-white mb-6 tracking-tight">Squib Brand Audit</h1>
                        <p className="text-lg sm:text-xl text-gray-400 font-normal">Analyze your social media performance with AI</p>
                        
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.2, duration: 0.3 }}
                          className="mt-8 w-full max-w-3xl mx-auto"
                        >
                          <AnimatePresence mode="wait">
                            {/* Platform Selection Step */}
                            {introStep === 'platform' && (
                              <motion.div
                                key="platform"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.3 }}
                                className="w-full min-h-[280px] relative"
                              >
                                <p className="text-lg text-gray-400 text-center mb-8">Choose the profile you want to analyze</p>
                                <div className="flex gap-6 justify-center">
                                <button
                                  onClick={() => {
                                    setPlatform("linkedin")
                                    setIntroStep('url')
                                  }}
                                  className="group relative cursor-pointer overflow-hidden bg-black/40 backdrop-blur-sm p-6 sm:p-8 rounded-2xl sm:rounded-3xl border border-gray-800 hover:border-gray-700 transition-all duration-300 hover:scale-[1.02] min-w-[140px] sm:min-w-[180px]"
                                >
                                  <div className="relative z-10 flex flex-col items-center">
                                    <div className="mb-3 sm:mb-4">
                                      <svg className="w-12 h-12 sm:w-16 sm:h-16 text-gray-500 group-hover:text-gray-300 transition-colors duration-300" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                                      </svg>
                                    </div>
                                    <h3 className="text-xl font-normal text-gray-400 group-hover:text-gray-200 transition-colors duration-300">LinkedIn</h3>
                                  </div>
                                  <div className="absolute inset-0 bg-gradient-to-br from-gray-700/0 to-gray-600/0 group-hover:from-gray-700/20 group-hover:to-gray-600/20 transition-all duration-300 rounded-3xl" />
                                </button>
                                
                                <button
                                  onClick={() => {
                                    setPlatform("twitter")
                                    setIntroStep('url')
                                  }}
                                  className="group relative cursor-pointer overflow-hidden bg-black/40 backdrop-blur-sm p-6 sm:p-8 rounded-2xl sm:rounded-3xl border border-gray-800 hover:border-gray-700 transition-all duration-300 hover:scale-[1.02] min-w-[140px] sm:min-w-[180px]"
                                >
                                  <div className="relative z-10 flex flex-col items-center">
                                    <div className="mb-3 sm:mb-4">
                                      <svg className="w-12 h-12 sm:w-16 sm:h-16 text-gray-500 group-hover:text-gray-300 transition-colors duration-300" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                      </svg>
                                    </div>
                                    <h3 className="text-xl font-normal text-gray-400 group-hover:text-gray-200 transition-colors duration-300">Twitter/X</h3>
                                  </div>
                                  <div className="absolute inset-0 bg-gradient-to-br from-gray-700/0 to-gray-600/0 group-hover:from-gray-700/20 group-hover:to-gray-600/20 transition-all duration-300 rounded-3xl" />
                                </button>
                              </div>
                            </motion.div>
                          )}
                          
                            {/* URL Input Step */}
                            {introStep === 'url' && platform && (
                              <motion.div
                                key="url"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.3 }}
                                className="w-full min-h-[280px] relative"
                              >
                                <div className="relative flex items-center justify-center mb-8">
                                  <button
                                    onClick={() => setIntroStep('platform')}
                                    className="absolute left-4 sm:left-[20%] p-2 text-gray-500 hover:text-gray-300 transition-colors"
                                  >
                                    <ChevronLeft className="w-5 h-5" />
                                  </button>
                                  <p className="text-lg text-gray-400 text-center">Enter your {platform === "linkedin" ? "LinkedIn" : "Twitter/X"} profile URL</p>
                                </div>
                                <div className="space-y-4 max-w-xl mx-auto">
                                <Input
                                  type="url"
                                  placeholder={platform === "linkedin" ? "https://www.linkedin.com/in/yourname/" : "https://x.com/yourhandle"}
                                  value={profileUrl}
                                  onChange={(e) => {
                                    setProfileUrl(e.target.value)
                                    setError(null) // Clear error when user types
                                  }}
                                  className="w-full h-14 text-base text-center bg-black/40 border-gray-800 text-white placeholder:text-gray-600 focus:border-gray-600 focus:bg-black/60 transition-all rounded-xl px-4"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && profileUrl) {
                                      setIntroStep('email')
                                    }
                                  }}
                                />
                                <AnimatePresence mode="wait">
                                  {error && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0, y: -20 }}
                                      animate={{ opacity: 1, height: "auto", y: 0 }}
                                      exit={{ opacity: 0, height: 0, y: -10 }}
                                      transition={{ 
                                        duration: 0.3,
                                        ease: "easeOut",
                                        opacity: { duration: 0.2 }
                                      }}
                                    >
                                      <p className="text-sm text-red-400 text-center pb-2">
                                        {error}
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                                <Button
                                  onClick={() => {
                                    // Validate URL before proceeding
                                    if (platform === 'linkedin') {
                                      const linkedinPattern = /^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9-]+\/?$/
                                      if (!linkedinPattern.test(profileUrl)) {
                                        setError('Please enter a valid LinkedIn profile URL (e.g., https://www.linkedin.com/in/yourname/)')
                                        return
                                      }
                                    }
                                    if (platform === 'twitter') {
                                      const twitterPattern = /^https:\/\/(www\.)?(twitter\.com|x\.com)\/[a-zA-Z0-9_]+\/?$/
                                      if (!twitterPattern.test(profileUrl)) {
                                        setError('Please enter a valid Twitter/X profile URL (e.g., https://x.com/yourhandle)')
                                        return
                                      }
                                    }
                                    setIntroStep('email')
                                  }}
                                  disabled={!profileUrl}
                                  className="w-full h-12 bg-gradient-to-r from-purple-600/80 to-purple-500/80 text-white hover:from-purple-600 hover:to-purple-500 disabled:opacity-50 disabled:from-purple-600/40 disabled:to-purple-500/40 transition-all"
                                >
                                  Continue
                                </Button>
                              </div>
                            </motion.div>
                          )}
                          
                          {/* Email Input Step */}
                          {introStep === 'email' && platform && profileUrl && (
                            <motion.div
                              key="email"
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -20 }}
                              transition={{ duration: 0.3 }}
                              className="w-full min-h-[280px] relative"
                            >
                              <div className="relative flex items-center justify-center mb-8">
                                <button
                                  onClick={() => setIntroStep('url')}
                                  className="absolute left-4 sm:left-[20%] p-2 text-gray-500 hover:text-gray-300 transition-colors"
                                >
                                  <ChevronLeft className="w-5 h-5" />
                                </button>
                                <p className="text-lg text-gray-400 text-center">Enter your email address</p>
                              </div>
                              <div className="space-y-4 max-w-xl mx-auto">
                                <Input
                                  type="email"
                                  placeholder="you@company.com"
                                  value={email}
                                  onChange={(e) => {
                                    setEmail(e.target.value)
                                    setError(null) // Clear error when user types
                                  }}
                                  className="w-full h-14 text-base text-center bg-black/40 border-gray-800 text-white placeholder:text-gray-600 focus:border-gray-600 focus:bg-black/60 transition-all rounded-xl px-4"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && email) {
                                      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
                                      if (!emailPattern.test(email)) {
                                        setError('Please enter a valid email address')
                                        return
                                      }
                                      startAudit()
                                    }
                                  }}
                                />
                                <AnimatePresence mode="wait">
                                  {error && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0, y: -20 }}
                                      animate={{ opacity: 1, height: "auto", y: 0 }}
                                      exit={{ opacity: 0, height: 0, y: -10 }}
                                      transition={{ 
                                        duration: 0.3,
                                        ease: "easeOut",
                                        opacity: { duration: 0.2 }
                                      }}
                                    >
                                      <p className="text-sm text-red-400 text-center pb-2">
                                        {error}
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                                <Button
                                  onClick={() => {
                                    // Validate email before proceeding
                                    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
                                    if (!emailPattern.test(email)) {
                                      setError('Please enter a valid email address')
                                      return
                                    }
                                    startAudit()
                                  }}
                                  disabled={!email}
                                  className="w-full h-12 bg-gradient-to-r from-purple-600/80 to-purple-500/80 text-white hover:from-purple-600 hover:to-purple-500 disabled:opacity-50 disabled:from-purple-600/40 disabled:to-purple-500/40 transition-all"
                                >
                                  Start Free Audit
                                </Button>
                              </div>
                            </motion.div>
                          )}
                          </AnimatePresence>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  )
}