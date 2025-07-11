"use client"

import { Button } from "@/components/ui/button"
import { HttpsProxyAgent } from "https-proxy-agent"

export default function TempTest() {
  const handleClick = async () => {
    const res = await fetch("https://api.brightdata.com/v1/get-proxy", {
      agent: new HttpsProxyAgent("http://brd.superproxy.io:33335"),
    })
  }

  return (
    <div className="fixed top-12 left-12 flex flex-col gap-4">
      <Button
        onClick={() => {
          console.log("Button clicked")
        }}
      >
        Click me
      </Button>
    </div>
  )
}
