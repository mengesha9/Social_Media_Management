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
    <div className="mx-auto mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 p-4 md:w-4/5 lg:w-2/3">
      {/* TODO: DOM-Make dark/lightmode work*/}
      <Cal
        namespace="demo"
        calLink="team/squib/demo"
        style={{
          width: "100%",
          height: "600px",
          overflow: "auto",
          backgroundColor: "white",
        }}
        config={{
          layout: "month_view",
        }}
      />
    </div>
  )
}
