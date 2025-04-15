import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "@/styles/tailwind.css"
import "@/styles/globals.css"

export const metadata: Metadata = {
  title: "Squib - AI-Powered Lead Insights",
  description: "Know Your Leads Like Never Before. Unlock deep, human-level lead profiles with Squib.",
  metadataBase: new URL('https://www.heysquib.com'),
  manifest: '/site.webmanifest',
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
      <body className={`${inter.className} antialiased`}>{children}</body>
    </html>
  )
}
