import * as React from "react"

export default function Code({ code }: { code: string }) {
  return (
    <div>
      <p>Your code is {code}</p>
    </div>
  )
}
