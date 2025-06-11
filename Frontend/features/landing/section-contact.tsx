import {
  ArrowUpRightIcon,
  PhoneIcon,
  PresentationChartBarIcon,
} from "@heroicons/react/24/outline"
import React, { useEffect, useState } from "react"
import { useRouter } from "next/router"
import Header from "./header/header"
import Cal, { getCalApi } from "@calcom/embed-react"
import { Button } from "@/components/ui/button"

import { cn } from "@/utils/ui/utils"

const useTheme = () => {
  const [theme, setTheme] = useState<"light" | "dark">("light")

  const getCurrentTheme = (): "light" | "dark" => {
    const isDark =
      document.documentElement.classList.contains("dark") ||
      document.documentElement.getAttribute("data-theme") === "dark" ||
      window.matchMedia("(prefers-color-scheme: dark)").matches
    return isDark ? "dark" : "light"
  }

  useEffect(() => {
    const detectTheme = () => {
      const currentTheme = getCurrentTheme()
      setTheme(currentTheme)
    }

    detectTheme()

    // Watch for changes
    const observer = new MutationObserver(detectTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    })

    // Listen for system theme changes
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    mediaQuery.addEventListener("change", detectTheme)

    return () => {
      observer.disconnect()
      mediaQuery.removeEventListener("change", detectTheme)
    }
  }, [])

  return { theme, getCurrentTheme }
}

const content: {
  key: string
  icon: React.ElementType
  label: string
  note: string
  value: string
  href?: string
}[] = [
  {
    key: "founders",
    icon: PresentationChartBarIcon,
    label: "Chat with Founders",
    note: "Speak with our founding team",
    value: "founders@heysquib.com",
  },
  {
    key: "demo",
    icon: PhoneIcon,
    label: "Information",
    note: "Let's talk shop",
    value: "info@heysquib.com",
    href: "mailto:info@heysquib.com",
  },
]

const DemoCalendar = ({ isActive }: { isActive: boolean }) => {
  const { theme, getCurrentTheme } = useTheme()

  useEffect(() => {
    if (!isActive) return
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      const currentTheme = getCurrentTheme()
      cal("ui", {
        hideEventTypeDetails: false,
        layout: "month_view",
        theme: currentTheme,
      })
    })()
  }, [theme, isActive, getCurrentTheme]) // Re-run when theme changes or when tab becomes active - possible optimization here for future but chilling with this for now

  return (
    <div className="w-full overflow-hidden rounded-lg">
      <Cal
        namespace="demo"
        calLink="team/squib/demo"
        style={{ width: "100%", height: "500px", overflow: "scroll" }}
        config={{ layout: "month_view", theme: getCurrentTheme() }}
      />
    </div>
  )
}

const PartnershipsCalendar = ({ isActive }: { isActive: boolean }) => {
  const { theme, getCurrentTheme } = useTheme()

  useEffect(() => {
    if (!isActive) return
    ;(async function () {
      const cal = await getCalApi({ namespace: "partnerships" })
      const currentTheme = getCurrentTheme()
      cal("ui", {
        hideEventTypeDetails: false,
        layout: "month_view",
        theme: currentTheme,
      })
    })()
  }, [theme, isActive, getCurrentTheme]) // Re-run when theme changes or when tab becomes active - possible optimization here for future but chilling with this for now

  return (
    <div className="w-full overflow-hidden rounded-lg">
      <Cal
        namespace="partnerships"
        calLink="team/squib/partnerships"
        style={{ width: "100%", height: "500px", overflow: "scroll" }}
        config={{ layout: "month_view", theme: getCurrentTheme() }}
      />
    </div>
  )
}

const ContactForm = () => {
  const [didSubmit, setDidSubmit] = useState<boolean | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    const didSubmit = localStorage.getItem("did_submit_contact") === "true"
    setDidSubmit(didSubmit)
  }, [])

  if (didSubmit === null) {
    return <></>
  }

  if (didSubmit) {
    return <DidSubmitView />
  }

  return (
    <div className="w-full">
      <div className="border-border bg-card mx-auto w-full max-w-2xl rounded-md border p-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-foreground text-lg font-medium">
            Welcome to Squib
          </h1>
          <p className="text-muted-foreground text-sm">
            Please provide the following information to proceed:
          </p>
        </div>

        {/* Go High Level form with dark mode support */}
        <div
          className={cn("ghl-form-container", theme === "dark" && "dark-theme")}
        >
          <iframe
            src="https://api.leadconnectorhq.com/widget/form/477aek7QMyrAPnJpEmFO"
            style={{
              width: "100%",
              height: "500px",
              overflow: "hidden",
              border: "none",
              borderRadius: "3px",
            }}
            id="inline-477aek7QMyrAPnJpEmFO"
            data-layout="{'id':'INLINE'}"
            data-trigger-type="alwaysShow"
            data-trigger-value=""
            data-activation-type="alwaysActivated"
            data-activation-value=""
            data-deactivation-type="neverDeactivate"
            data-deactivation-value=""
            data-form-name="Contact form"
            data-layout-iframe-id="inline-477aek7QMyrAPnJpEmFO"
            data-form-id="477aek7QMyrAPnJpEmFO"
            title="Contact form"
          />
          <script src="https://link.msgsndr.com/js/form_embed.js"></script>

          {/* Bullshit dark mode CSS injection that we need to do because GHL is a piece of shit */}
          <style jsx global>{`
            .ghl-form-container {
              transition: all 0.3s ease;
            }

            ${theme === "dark"
              ? `
              .dark-theme iframe {
                filter: invert(0.92) hue-rotate(150deg) brightness(1.2) contrast(0.8) saturate(1.3);
                background: hsl(var(--background)) !important;
                border-radius: 6px;
              }
              
              .dark-theme iframe img,
              .dark-theme iframe video,
              .dark-theme iframe [style*="background-image"] {
                filter: invert(1) hue-rotate(150deg);
              }
              
              /* Ensure the iframe blends well with dark theme */
              .dark-theme iframe::before {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: hsl(var(--background));
                opacity: 0.1;
                pointer-events: none;
                z-index: 1;
              }
            `
              : ""}
          `}</style>
        </div>
      </div>
    </div>
  )
}

const SectionContact = () => {
  const [activeTab, setActiveTab] = useState<
    "Questions" | "Demo" | "Partnerships"
  >("Questions")
  const [copied, setCopied] = useState({
    founders: false,
    demo: false,
  })
  const { theme } = useTheme()

  const copyToClipboard = async (value: string, key: string) => {
    if (!navigator.clipboard) {
      const textArea = document.createElement("textarea")
      textArea.value = value
      document.body.appendChild(textArea)
      textArea.select()
      try {
        document.execCommand("copy")
        setCopied({ ...copied, [key]: true })
      } catch {}
      document.body.removeChild(textArea)
    } else {
      try {
        await navigator.clipboard.writeText(value)
        setCopied({ ...copied, [key]: true })
      } catch {}
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setCopied({ founders: false, demo: false })
    }, 2000)

    return () => clearTimeout(timer)
  }, [copied])

  // Dynamic dot pattern color based on theme - using CSS custom properties
  const getDotPatternColor = () => {
    if (typeof window === "undefined") return "rgba(100, 100, 100, 0.6)"
    const element = document.documentElement
    const patternColor = getComputedStyle(element)
      .getPropertyValue("--color-pattern-dots")
      .trim()
    return (
      patternColor ||
      (theme === "dark"
        ? "rgba(200, 200, 200, 0.4)"
        : "rgba(100, 100, 100, 0.6)")
    )
  }

  const [dotPatternColor, setDotPatternColor] = useState(() =>
    getDotPatternColor()
  )

  useEffect(() => {
    setDotPatternColor(getDotPatternColor())
  }, [theme])

  return (
    <div
      id="contact"
      className="bg-background-secondary relative scroll-mt-20 overflow-hidden py-10 md:py-20"
    >
      <div className="flex flex-col px-4 pt-16 sm:pt-24">
        <Header
          title="Contact Squib"
          subtitle="Have questions? We'd love to hear from you. Send us a message and we'll respond wickedly fast."
          defaultView
          className="mb-12"
          headingLevel="h1"
        />
      </div>

      <div
        className="pointer-events-none absolute top-0 left-0 h-[60%] w-full opacity-20"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='12' cy='12' r='2' fill='${encodeURIComponent(dotPatternColor)}'/%3E%3C/svg%3E")`,
          backgroundSize: "24px 24px",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
        }}
      />

      <div className="absolute inset-0 opacity-20">
        <div className="bg-primary absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[180px]"></div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-screen-lg px-4">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
          {/* Left side navigation - shows on top for mobile, left side for desktop */}
          <div className="order-1 flex w-full flex-col gap-6 lg:order-none lg:w-1/4">
            <div className="border-border bg-card flex flex-col rounded-lg border p-1 lg:p-2">
              {["Questions", "Demo", "Partnerships"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab as typeof activeTab)}
                  className={cn(
                    "flex cursor-pointer items-center justify-center rounded-md px-4 py-3 text-center font-medium transition-all duration-200 lg:justify-start lg:text-left",
                    activeTab === tab
                      ? "bg-primary/30 text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Contact Cards - Hidden on mobile, shown on sm screens and above */}
            <div className="hidden sm:grid sm:grid-cols-1 sm:gap-4 md:grid-cols-2 lg:grid-cols-1">
              {content.map((item, index) => (
                <div
                  className="border-border bg-card flex flex-col gap-3 rounded-lg border p-3"
                  key={index}
                >
                  <div className="border-border flex w-fit flex-row items-center justify-center rounded-md border p-2">
                    {React.createElement(item.icon, { className: "w-5 h-5" })}
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                      <p className="text-md text-foreground font-semibold">
                        {item.label}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {item.note}
                      </p>
                    </div>
                    <div
                      className="group flex h-5 cursor-pointer flex-row items-center gap-2"
                      onClick={() =>
                        item.href
                          ? window.open(item.href, "_blank")
                          : copyToClipboard(item.value, item.key)
                      }
                    >
                      <div className="border-border group-hover:bg-muted flex w-fit flex-row items-center justify-center rounded-md border p-1 transition-all duration-300">
                        <ArrowUpRightIcon className="h-2 w-2" />
                      </div>
                      <p className="text-muted-foreground group-hover:text-foreground pb-[1px] text-sm transition-all duration-300">
                        {item.value}
                      </p>
                      {copied[item.key as keyof typeof copied] && (
                        <span className="text-primary ml-1 text-xs">
                          Copied!
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right side content */}
          <div className="order-2 w-full lg:order-none lg:w-3/4">
            {activeTab === "Demo" && (
              <DemoCalendar isActive={activeTab === "Demo"} />
            )}
            {activeTab === "Partnerships" && (
              <PartnershipsCalendar isActive={activeTab === "Partnerships"} />
            )}
            {activeTab === "Questions" && <ContactForm />}
          </div>

          {/* Mobile Contact Cards - Shown only on true mobile, hidden on sm screens and above */}
          <div className="order-3 mt-8 flex w-full flex-col gap-4 sm:hidden">
            {content.map((item, index) => (
              <div
                className="border-border bg-card flex flex-col gap-3 rounded-lg border p-3"
                key={index}
              >
                <div className="border-border flex w-fit flex-row items-center justify-center rounded-md border p-2">
                  {React.createElement(item.icon, { className: "w-5 h-5" })}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <p className="text-md text-foreground font-semibold">
                      {item.label}
                    </p>
                    <p className="text-muted-foreground text-sm">{item.note}</p>
                  </div>
                  <div
                    className="group flex h-5 cursor-pointer flex-row items-center gap-2"
                    onClick={() =>
                      item.href
                        ? window.open(item.href, "_blank")
                        : copyToClipboard(item.value, item.key)
                    }
                  >
                    <div className="border-border group-hover:bg-muted flex w-fit flex-row items-center justify-center rounded-md border p-1 transition-all duration-300">
                      <ArrowUpRightIcon className="h-2 w-2" />
                    </div>
                    <p className="text-muted-foreground group-hover:text-foreground pb-[1px] text-sm transition-all duration-300">
                      {item.value}
                    </p>
                    {copied[item.key as keyof typeof copied] && (
                      <span className="text-primary ml-1 text-xs">Copied!</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionContact

const DidSubmitView = () => {
  const router = useRouter()

  return (
    <div className="w-full">
      <div className="border-border bg-card mx-auto w-full max-w-2xl rounded-md border p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="bg-primary/10 flex h-16 w-16 items-center justify-center rounded-full">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="text-primary h-8 w-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          <h1 className="text-foreground text-2xl font-semibold">
            Thank you for your message
          </h2>

          <p className="text-muted-foreground max-w-md">
            We've received your inquiry and our team will get back to you
            wickedly fast. We appreciate your interest in Squib!
          </p>

          <Button
            className="mt-2"
            onClick={() => {
              localStorage.removeItem("did_submit_contact")
              router.reload()
            }}
          >
            Submit another message
          </Button>
        </div>
      </div>
    </div>
  )
}
