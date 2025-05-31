import { Toaster } from "@/components/ui/sonner"
import { createClient } from "@/lib/supabase/server"
import InnerFlowgladProvider from "@/providers/inner-flowglad-provider"
import "@/styles/globals.css"
import "@/styles/tailwind.css"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import Script from "next/script"

export const metadata: Metadata = {
  title: "Persona by Squib",
  description:
    "Were Squib, we build digital twins of companies and brands to grow them hands free on social media. Our agents post, comment, and engage just like you.",
  metadataBase: new URL("https://www.heysquib.com"),
  keywords: [
    "AI Twitter automation",
    "digital twin social media",
    "AI social media manager",
    "Twitter agent",
    "AI content creation",
    "social media automation",
    "AI marketing agent",
    "automated posting",
    "Twitter growth",
    "AI engagement",
  ],
  authors: [{ name: "Squib" }],
  creator: "Squib",
  publisher: "Squib",
  openGraph: {
    title: "Persona by Squib - AI Twitter Automation",
    description:
      "Automate your Twitter presence with AI digital twins. Custom agents that post, engage, and grow your social media automatically.",
    url: "https://www.heysquib.com",
    siteName: "Persona by Squib",
    images: [
      {
        url: "/og-image.png", // TODO: Create this image
        width: 1200,
        height: 630,
        alt: "Persona by Squib - AI Twitter Automation",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Persona by Squib - AI Twitter Automation",
    description:
      "Automate your Twitter presence with AI digital twins. Deploy in 60 seconds.",
    images: ["/og-image.png"], // TODO: Create this image
    creator: "@heysquib",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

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
      <body className={`${inter.className} antialiased`}>
        <InnerFlowgladProvider loadBilling={!!user}>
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
        </InnerFlowgladProvider>
      </body>
    </html>
  )
}
