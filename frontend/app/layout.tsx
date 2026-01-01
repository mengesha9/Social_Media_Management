import PostHogProvider from "@/components/providers/posthog-provider"
import SentryUserWrapper from "@/components/providers/sentry-user-wrapper"
import { Toaster } from "@/components/ui/sonner"
import GlobalHeader from "@/features/navigation/global-header/global-header"
import { createClient } from "@/lib/supabase/server"
import { TRPCProvider } from "@/lib/trpc/react"
import "@/styles/tailwind.css"
import { FlowgladProvider } from "@flowglad/react"
import { Analytics } from "@vercel/analytics/next"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import localFont from "next/font/local"
import Script from "next/script"

// Force dynamic rendering for root layout to avoid static generation issues with auth providers
// export const dynamic = "force-dynamic"
// ! I WILL COME BACK HERE TO MAKE SURE THIS WORKS
// TODO: Above

export const metadata: Metadata = {
  title: "Persona by Squib",
  description:
    "Squib is the agency platform for client management. Deploy AI personas, automate social campaigns, and scale client growth without hiring.",
  metadataBase: new URL("https://www.heysquib.com"),
  alternates: {
    canonical: "https://www.heysquib.com",
  },
  keywords: [
    "AI Twitter automation",
    "digital persona social media",
    "AI social media manager",
    "Twitter agent",
    "AI content creation",
    "social media automation",
    "AI marketing agent",
    "automated posting",
    "PR agency",
    "Marketing agency",
  ],
  authors: [{ name: "Squib" }],
  creator: "Squib",
  publisher: "Squib",
  openGraph: {
    title: "Persona by Squib - Agency Client Management",
    description:
      "The go-to tool for agencies to automate client social growth and scale without hiring.",
    url: "https://www.heysquib.com",
    siteName: "Persona by Squib",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Persona by Squib - Agency Client Management",
    description:
      "The go-to tool for agencies to automate client social growth and scale without hiring.",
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

const themeInitScript = `
  (function() {
    try {
      var theme = localStorage.getItem('theme');
      if (theme === 'dark' || theme === 'light') {
        document.documentElement.classList.add(theme);
      } else {
        // Default to dark mode for new users
        document.documentElement.classList.add('dark');
      }
    } catch (e) {
      // Default to dark mode on error
      document.documentElement.classList.add('dark');
    }
  })();
`

const webpackChunkFixScript = `
  (function() {
    try {
      var chunkGlobalName = 'webpackChunk_N_E';
      var globalObj = typeof self !== 'undefined' ? self : typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : {};
      
      if (globalObj[chunkGlobalName]) {
        var existing = globalObj[chunkGlobalName];
        if (Array.isArray(existing)) {
          try {
            var originalPush = existing.push;
            existing.push = originalPush;
          } catch (e) {
            globalObj[chunkGlobalName] = Array.from(existing);
          }
        }
      } else {
        globalObj[chunkGlobalName] = [];
      }
    } catch (e) {
    }
  })();
`

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  let user = null
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    user = data.user
  } catch {
    // Handle static generation or other errors
  }

  const useFlowglad = process.env.USE_FLOWGLAD === "true"

  const content = (
    <>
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
          position="top-center"
          toastOptions={{
            duration: 5000,
          }}
          offset={16}
        />
      </div>
      <SentryUserWrapper>
        <PostHogProvider>
          <TRPCProvider>
            <GlobalHeader />
            {children}
          </TRPCProvider>
        </PostHogProvider>
      </SentryUserWrapper>
    </>
  )

  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        {/* This is to add dark mode */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} suppressHydrationWarning />
        {/* Fix for webpack chunk loading error on older browsers */}
        <script
          dangerouslySetInnerHTML={{ __html: webpackChunkFixScript }}
          suppressHydrationWarning
        />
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
        suppressHydrationWarning
      >
        {useFlowglad && user ? (
          <FlowgladProvider loadBilling={true}>{content}</FlowgladProvider>
        ) : (
          content
        )}
        <Analytics />
      </body>
    </html>
  )
}
