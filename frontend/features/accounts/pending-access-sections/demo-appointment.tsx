"use client"

import Cal, { getCalApi } from "@calcom/embed-react"
import { useEffect } from "react"

export default function DemoAppointment({
  calLink = "team/squib/demo",
  style = {},
}: {
  calLink?: string
  style?: React.CSSProperties
}) {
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
      // use cal("on", ...) to eventually save to db to not let users book multiple times
    })()
  }, [])

  return (
    <Cal
      namespace="demo"
      calLink={calLink}
      style={{
        width: "100%",

        ...style,
      }}
      config={{
        layout: "month_view",
      }}
    />
  )
}
