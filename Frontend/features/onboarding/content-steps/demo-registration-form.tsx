import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect } from "react"

export function DemoRegistrationForm({ link }: { link: string }) {
  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", {
        hideEventTypeDetails: false,
        layout: "month_view",
        theme: "light",
        styles: {
          branding: {
            brandColor: "#000000",
          },
        },
      })
    })()
  }, [])

  return (
    <div className="flex h-fit flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Schedule a Demo</h3>
        <p className="text-muted-foreground text-sm">
          Schedule a demo with our team to learn more about our product and how
          it can help your business.
        </p>
      </div>

      <div className="flex w-3/4 flex-col gap-4 rounded-md border border-gray-200 p-4">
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
