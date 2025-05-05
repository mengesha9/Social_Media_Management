import Navigation from "@/features/navigation/main-nav/navigation"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex">
      <nav className="3xl:w-90 w-52 shrink-0 p-2 lg:w-60 xl:w-72">
        <Navigation />
      </nav>
      <main className="flex-grow p-2 pr-4">{children}</main>
    </div>
  )
}
