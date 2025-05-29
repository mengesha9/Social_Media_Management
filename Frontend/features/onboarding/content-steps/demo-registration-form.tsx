import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect } from "react"

export function DemoRegistrationForm({ link }: { link: string }) {
  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
    })()
  }, [])

  return (
    <div className="mt-4 flex w-3/4 flex-col gap-4 rounded-md border border-gray-200 p-4">
      <Cal
        namespace="demo"
        calLink={link}
        style={{
          width: "100%",
          minHeight: "600px",
        }}
        config={{
          layout: "month_view",
        }}
      />
    </div>
  )
}
