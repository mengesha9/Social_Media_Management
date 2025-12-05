import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getAllDocs } from "@/lib/docs"
import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  BookOpen,
  Code,
  FileText,
  GraduationCap,
  HelpCircle,
  Rocket,
  Settings,
  Shield,
  Users,
  Zap,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Documentation - Persona by Squib",
  description:
    "Everything you need to know about using Persona by Squib to build and deploy AI-powered digital twins for social media automation.",
  alternates: {
    canonical: "https://www.heysquib.com/docs",
  },
  openGraph: {
    title: "Documentation - Persona by Squib",
    description:
      "Everything you need to know about using Persona by Squib to build and deploy AI-powered digital twins for social media automation.",
    type: "website",
    url: "https://www.heysquib.com/docs",
  },
}

// Available icons for distribution
const availableIcons: LucideIcon[] = [
  BookOpen,
  FileText,
  GraduationCap,
  Rocket,
  Settings,
  Users,
  Code,
  Zap,
  Shield,
  BarChart3,
  HelpCircle,
]

// Pattern-based icon suggestions
const getSuggestedIcon = (doc: {
  title: string
  category?: string
  description?: string
}): LucideIcon | null => {
  const titleLower = doc.title.toLowerCase()
  const categoryLower = doc.category?.toLowerCase() || ""
  const descriptionLower = doc.description?.toLowerCase() || ""
  const searchText = `${titleLower} ${categoryLower} ${descriptionLower}`

  // Priority-based matching for better accuracy
  if (
    /\b(getting started|quick start|introduction|begin|start|onboarding|overview)\b/.test(
      searchText,
    )
  ) {
    return Rocket
  }
  if (/\b(guide|tutorial|walkthrough|how to|learn|step|instructions)\b/.test(searchText)) {
    return GraduationCap
  }
  if (/\b(api|reference|endpoint|integration|webhook|developer|technical)\b/.test(searchText)) {
    return Code
  }
  if (/\b(settings|configuration|setup|preferences|options|customize)\b/.test(searchText)) {
    return Settings
  }
  if (
    /\b(team|collaboration|users|members|permissions|access|account|profile)\b/.test(searchText)
  ) {
    return Users
  }
  if (/\b(security|auth|authentication|privacy|secure|protected)\b/.test(searchText)) {
    return Shield
  }
  if (/\b(analytics|metrics|stats|dashboard|report|insights|data|tracking)\b/.test(searchText)) {
    return BarChart3
  }
  if (/\b(faq|help|support|troubleshoot|issue|problem|question|common)\b/.test(searchText)) {
    return HelpCircle
  }
  if (/\b(automation|workflow|action|trigger|power|schedule|post|engage)\b/.test(searchText)) {
    return Zap
  }
  if (/\b(platform|social|twitter|linkedin|instagram|facebook|channel)\b/.test(searchText)) {
    return FileText
  }

  return null
}

// Assign unique icons to all docs ensuring no duplicates
const assignUniqueIcons = (
  docs: Array<{ title: string; category?: string; description?: string }>,
): LucideIcon[] => {
  const assignedIcons: (LucideIcon | null)[] = []
  const usedIcons = new Set<LucideIcon>()

  // First pass: assign pattern-matched icons (only if not already used)
  for (const doc of docs) {
    const suggestedIcon = getSuggestedIcon(doc)

    if (suggestedIcon && !usedIcons.has(suggestedIcon)) {
      assignedIcons.push(suggestedIcon)
      usedIcons.add(suggestedIcon)
    } else {
      assignedIcons.push(null) // Placeholder, will be filled in second pass
    }
  }

  // Second pass: assign remaining icons to docs without matches
  const availableIconsList = availableIcons.filter((icon) => !usedIcons.has(icon))
  let availableIndex = 0

  for (let i = 0; i < assignedIcons.length; i++) {
    if (assignedIcons[i] === null) {
      // Use available icons first, then cycle through all icons if needed
      if (availableIndex < availableIconsList.length) {
        assignedIcons[i] = availableIconsList[availableIndex]
        usedIcons.add(availableIconsList[availableIndex])
        availableIndex++
      } else {
        // Cycle through all icons if we have more docs than icons
        const cycleIndex = (i - availableIconsList.length) % availableIcons.length
        assignedIcons[i] = availableIcons[cycleIndex]
      }
    }
  }

  return assignedIcons as LucideIcon[]
}

export default async function DocsPage() {
  const docs = await getAllDocs()

  if (docs.length === 0) {
    return (
      <div className="bg-background flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <div className="px-4 text-center">
          <BookOpen className="text-muted-foreground mx-auto mb-4 h-12 w-12" />
          <h1 className="text-foreground mb-2 text-2xl font-semibold">
            No documentation available
          </h1>
          <p className="text-muted-foreground">Check back soon for documentation.</p>
        </div>
      </div>
    )
  }

  // Assign unique icons to all docs
  const docIcons = assignUniqueIcons(docs)

  return (
    <div className="bg-background flex min-h-[calc(100vh-4rem)] justify-center">
      <div className="w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Header Section */}
        <header className="mb-12 sm:mb-16 lg:mb-20">
          <div
            className="bg-primary/10 text-primary mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium"
            aria-label="Documentation badge"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Documentation</span>
          </div>
          <h1 className="text-foreground mb-4 text-4xl font-bold tracking-tight sm:mb-6 sm:text-5xl lg:text-6xl">
            Everything you need to know
          </h1>
          <p className="text-muted-foreground max-w-3xl text-base leading-relaxed sm:text-lg lg:text-xl">
            Comprehensive guides and documentation to help you build and deploy AI-powered digital
            twins with Persona by Squib.
          </p>
        </header>

        {/* Docs Grid */}
        <div
          className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3"
          role="list"
          aria-label="Documentation articles"
        >
          {docs.map((doc, index) => {
            const Icon = docIcons[index]
            return (
              <Link
                key={doc.slug}
                href={`/docs/${doc.slug}`}
                className="group focus-visible:ring-primary rounded-xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                aria-label={`Read ${doc.title} documentation`}
                role="listitem"
              >
                <Card className="bg-background-secondary hover:bg-muted/50 hover:border-primary/20 border-border/50 focus-within:ring-primary relative h-full overflow-hidden transition-all duration-300 ease-out will-change-transform group-hover:shadow-xl focus-within:ring-2 focus-within:ring-offset-2 hover:-translate-y-1.5">
                  {/* Subtle gradient overlay on hover */}
                  <div
                    className="from-primary/5 pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    aria-hidden="true"
                  />

                  <CardHeader className="relative z-10 pb-4">
                    <div className="flex items-start gap-4">
                      <div className="mt-1 flex-shrink-0">
                        <div
                          className="bg-primary/10 text-primary group-hover:bg-primary/20 rounded-lg p-2.5 transition-all duration-300 will-change-transform group-hover:scale-110"
                          aria-hidden="true"
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-foreground group-hover:text-foreground mb-2 text-lg leading-tight transition-colors duration-300 sm:text-xl">
                          {doc.title}
                        </CardTitle>
                        {doc.description && (
                          <CardDescription className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
                            {doc.description}
                          </CardDescription>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10 pt-0 pb-6">
                    <div className="text-muted-foreground group-hover:text-foreground flex items-center gap-2 text-sm font-medium transition-colors duration-300">
                      <span>Read more</span>
                      <span
                        className="inline-block transition-transform duration-300 will-change-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      >
                        →
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
