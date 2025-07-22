import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Home, Search, ArrowLeft, Rocket, Users, FileQuestion, HelpCircle } from "lucide-react"
import Link from "next/link"

export default function NotFound() {
  const suggestedPages = [
    {
      title: "Dashboard",
      description: "View your agents and analytics",
      href: "/dashboard",
      icon: Home,
      badge: null
    },
    {
      title: "Browse Agents",
      description: "Explore our AI agent marketplace",
      href: "/agents",
      icon: Users,
      badge: "Popular"
    },
    {
      title: "Build an Agent",
      description: "Create your own AI digital twin",
      href: "/build-agent",
      icon: Rocket,
      badge: null
    }
  ]

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl space-y-8">
        {/* Main Error Message */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="rounded-full bg-muted p-6">
              <FileQuestion className="h-16 w-16 text-muted-foreground" />
            </div>
          </div>
          
          <div className="space-y-2">
            <h1 className="text-7xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              404
            </h1>
            <h2 className="text-3xl font-bold">Page Not Found</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              The page you're looking for has wandered off into the digital void. 
              Let's get you back on track.
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link href="/">
            <Button size="lg" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button size="lg" variant="outline" className="gap-2">
              <Search className="h-4 w-4" />
              Go to Dashboard
            </Button>
          </Link>
        </div>

        {/* Suggested Pages */}
        <div className="space-y-4">
          <h3 className="text-center text-lg font-semibold">You might be looking for</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {suggestedPages.map((page) => (
              <Link key={page.href} href={page.href}>
                <Card className="hover:shadow-lg transition-all hover:scale-[1.02] cursor-pointer h-full">
                  <CardHeader className="space-y-1">
                    <div className="flex items-start justify-between">
                      <page.icon className="h-8 w-8 text-primary" />
                      {page.badge && (
                        <Badge variant="secondary" className="text-xs">
                          {page.badge}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">{page.title}</CardTitle>
                    <CardDescription className="text-sm">
                      {page.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Help Section */}
        <Card className="bg-muted/50">
          <CardContent className="flex items-center justify-between p-6">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-background p-3">
                <HelpCircle className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h4 className="font-semibold">Need Help?</h4>
                <p className="text-sm text-muted-foreground">
                  If you continue to experience issues, our support team is here to help.
                </p>
              </div>
            </div>
            <Link href="mailto:support@heysquib.com">
              <Button variant="outline" size="sm">
                Contact Support
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
