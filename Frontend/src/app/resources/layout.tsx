import LandingFooter from "@/components/landing/landing-footer"
import LandingNavigation from "@/components/landing/landing-navigation"

export default async function ResourcesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col pt-20">
      <LandingNavigation />
      {children}
      <LandingFooter />
    </div>
  )
}
