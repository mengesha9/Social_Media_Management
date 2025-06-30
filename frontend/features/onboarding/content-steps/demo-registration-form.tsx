import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect, useState } from "react"

export function DemoRegistrationForm({ link }: { link: string }) {
  const [theme, setTheme] = useState<"light" | "dark">("light")

  useEffect(() => {
    // Check localStorage for theme preference
    const storedTheme = localStorage.getItem("theme")
    if (storedTheme === "dark" || storedTheme === "light") {
      setTheme(storedTheme)
    }
  }, [])

  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", {
        hideEventTypeDetails: false,
        layout: "month_view",
        theme: theme,
        styles: {
          branding: {
            brandColor: "#000000",
          },
        },
      })
    })()
  }, [theme])

  return (
    <div className="flex h-fit flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Schedule your first curation</h3>
        <p className="text-muted-foreground text-sm">
          Schedule a call with our team to take a quick look at how your agent
          thinks, talks, and behaves.
        </p>
      </div>

      <div className="flex w-full max-w-4xl flex-col gap-4 rounded-md border">
        <Cal
          namespace="demo"
          calLink={link}
          style={{
            width: "100%",
            minHeight: "400px",
          }}
          config={{
            layout: "month_view",
          }}
        />
      </div>
    </div>
  )
}
