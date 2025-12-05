import Flowglad from "@flowglad/node"
import logger from "@squib/logger"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    console.log("in pricing route")
    console.log("FLOWGLAD_SECRET_KEY", process.env.FLOWGLAD_SECRET_KEY)
    const flowglad = new Flowglad({
      apiKey: process.env.FLOWGLAD_SECRET_KEY!,
    })

    const pricing = await flowglad.pricingModels.retrieveDefault()
    return NextResponse.json(pricing)
  } catch (error) {
    logger.error("Failed to fetch pricing:", error)
    return NextResponse.json({ error: "Failed to fetch pricing" }, { status: 500 })
  }
}
