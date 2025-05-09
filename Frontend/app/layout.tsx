import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "@/styles/tailwind.css"
import "@/styles/globals.css"
import { Toaster } from "@/components/ui/sonner"

export const metadata: Metadata = {
  title: "Agents By Squib",
  description:
    "Squib builds AI agents that act as digital clones of your brand - posting, engaging, and turning your audience into an autonomous sales pipeline.",
  metadataBase: new URL("https://www.heysquib.com"),
  manifest: "/site.webmanifest",
}

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className={`${inter.className} antialiased`}>
        {children}
        <div className="hidden md:block">
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 5000, // Open for 5 seconds by default
            }}
          />
        </div>
        <div className="md:hidden">
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 5000, // Open for 5 seconds by default
            }}
          />
        </div>
      </body>
    </html>
  )
}
