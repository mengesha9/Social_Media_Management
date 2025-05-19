import type { Metadata } from "next"
import { Inter } from "next/font/google"
import Script from "next/script"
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
        {children}
      </body>
    </html>
  )
}
