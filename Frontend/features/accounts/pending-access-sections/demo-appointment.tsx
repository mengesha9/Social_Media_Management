import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect } from "react"

export default function DemoAppointment() {
  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
    })()
  }, [])
  return (
    <div className="mx-auto mt-4 flex w-1/2 flex-col gap-4 rounded-md border border-gray-200 p-4">
      {/* TODO: DOM-Make dark/lightmode work*/}
      <Cal
        namespace="demo"
        calLink="team/squib/demo"
        style={{
          width: "100%",
          height: "100%",
          overflow: "scroll",
          backgroundColor: "white",
        }}
        config={{ layout: "month_view" }}
      />
    </div>
  )
}
