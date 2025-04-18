import Navigation from "@/features/navigation/main-nav/navigation"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-12">
      <nav className="col-span-2 p-2">
        <Navigation />
      </nav>
      <main className="col-span-10 p-2 pr-4">{children}</main>
    </div>
  )
}
