import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect } from "react"

export default function DemoAppointment() {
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
    <div className="w-screen px-4">
      <div className="mx-auto mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white md:w-4/5 lg:w-2/3">
        <Cal
          namespace="demo"
          calLink="team/squib/demo"
          style={{
            width: "100%",
            minHeight: "600px",
          }}
          config={{
            layout: "month_view",
          }}
        />
      </div>
    </div>
  )
}
