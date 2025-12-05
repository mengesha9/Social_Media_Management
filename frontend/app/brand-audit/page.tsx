import { Metadata } from "next"
import BrandAuditClient from "./brand-audit-client"

export const metadata: Metadata = {
  title: "Free Brand Audit - Analyze Your Social Media Performance | Squib",
  description:
    "Get a comprehensive analysis of your LinkedIn or Twitter profile. Discover your voice consistency, content performance, engagement quality, and growth opportunities.",
  keywords:
    "brand audit, social media analysis, linkedin profile analysis, twitter profile analysis, content performance, engagement metrics",
  openGraph: {
    title: "Free Brand Audit - Analyze Your Social Media Performance",
    description:
      "Get actionable insights on your LinkedIn or Twitter profile performance with our AI-powered brand audit tool.",
    type: "website",
  },
}

export default function BrandAuditPage() {
  return <BrandAuditClient />
}
