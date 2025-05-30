import { Toaster } from "@/components/ui/sonner"
import "@/styles/globals.css"
import "@/styles/tailwind.css"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import Script from "next/script"
import localFont from "next/font/local"
import FlowgladProvider from "@/providers/flowglad-provider"

export const metadata: Metadata = {
  title: "HeySquib by Squib Labs",
  description:
    "Squib builds AI-powered digital twins that model human behavior to grow brands fully autonomously - automating content, engagement, and growth on X.",
  metadataBase: new URL("https://www.heysquib.com"),
  icons: {
    icon: [
      {
        rel: "icon",
        type: "image/svg+xml",
        url: "/favicon/favicon-dark.svg",
        media: "(prefers-color-scheme: dark)",
      },
      {
        rel: "icon",
        type: "image/svg+xml",
        url: "/favicon/favicon-light.svg",
        media: "(prefers-color-scheme: light)",
      },
    ],
  },
}

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
})

const interDisplay = localFont({
  src: [
    {
      path: "../fonts/InterDisplay-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/InterDisplay-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-inter-display",
})

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <Script id="google-tag-manager" strategy="beforeInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-NXZN5QR5');`}
        </Script>
        <Script id="rb2b-script" strategy="afterInteractive">
          {`!function(){var reb2b=window.reb2b=window.reb2b||[];if(reb2b.invoked)return;reb2b.invoked=true;reb2b.methods=["identify","collect"];reb2b.factory=function(method){return function(){var args=Array.prototype.slice.call(arguments);args.unshift(method);reb2b.push(args);return reb2b;};};for(var i=0;i<reb2b.methods.length;i++){var key=reb2b.methods[i];reb2b[key]=reb2b.factory(key);}reb2b.load=function(key){var script=document.createElement("script");script.type="text/javascript";script.async=true;script.src="https://s3-us-west-2.amazonaws.com/b2bjsstore/b/"+key+"/VN080HXVWD6J.js.gz";var first=document.getElementsByTagName("script")[0];first.parentNode.insertBefore(script,first);};reb2b.SNIPPET_VERSION="1.0.1";reb2b.load("VN080HXVWD6J");}();`}
        </Script>
      </head>
      <body
        className={`${inter.variable} ${interDisplay.variable} antialiased`}
      >
        <FlowgladProvider>
          <noscript>
            <iframe
              src="https://www.googletagmanager.com/ns.html?id=GTM-NXZN5QR5"
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
          <div className="hidden md:block">
            <Toaster
              position="bottom-right"
              toastOptions={{
                duration: 5000,
              }}
            />
          </div>
          <div className="md:hidden">
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 5000,
              }}
            />
          </div>
          {children}
        </FlowgladProvider>
      </body>
    </html>
  )
}
