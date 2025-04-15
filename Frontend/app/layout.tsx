import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "@/styles/tailwind.css"
import "@/styles/globals.css"

export const metadata: Metadata = {
  title: "Agents by Squib",
  description: "Agents by Squib",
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
