import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export async function POST() {
  try {
    const store = await cookies()
    store.set("session", "", {
      expires: new Date(0),
      path: "/",
      domain:
        process.env.NODE_ENV === "production"
          ? "heysquib.com"
          : "localhost.com",
      maxAge: 0,
    })
    return NextResponse.json({ status: "success" })
  } catch (error) {
    console.error("Error during sign-out:", error)
    return NextResponse.json({ status: "error" }, { status: 500 })
  }
}
