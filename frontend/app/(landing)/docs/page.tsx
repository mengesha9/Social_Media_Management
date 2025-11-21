import Link from "next/link"
import { getAllDocs } from "@/lib/docs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Documentation - Persona by Squib",
  description: "Everything you need to know about using Persona by Squib to build and deploy AI-powered digital twins for social media automation.",
  alternates: {
    canonical: "https://www.heysquib.com/docs",
  },
  openGraph: {
    title: "Documentation - Persona by Squib",
    description: "Everything you need to know about using Persona by Squib to build and deploy AI-powered digital twins for social media automation.",
    type: "website",
    url: "https://www.heysquib.com/docs",
  },
}

export default async function DocsPage() {
  const docs = await getAllDocs()

  return (
    <div className="flex justify-center pt-20 ">
      <div className="max-w-7xl px-4 pb-16">
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight mb-4 text-foreground">Documentation</h1>
          <p className="text-lg text-muted-foreground">
            Everything you need to know about using Persona by Squib to build and deploy AI-powered digital twins.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {docs.map((doc) => (
            <Link key={doc.slug} href={`/docs/${doc.slug}`} className="group">
              <Card className="h-full transition-all duration-200 hover:bg-muted/50 hover:border-border-hover group-hover:shadow-sm">
                <CardHeader>
                  <CardTitle className="text-xl text-foreground group-hover:text-muted-foreground transition-colors duration-200">{doc.title}</CardTitle>
                  {doc.description && (
                    <CardDescription className="text-muted-foreground">{doc.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground group-hover:text-muted-foreground transition-colors duration-200">
                    Click to read more →
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}