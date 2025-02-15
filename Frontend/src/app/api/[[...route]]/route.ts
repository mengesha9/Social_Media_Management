import { Hono } from "hono"
import { handle } from "hono/vercel"
import agent from "@/features/agents/server/route"

const app = new Hono().basePath("/api")

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const routes = app.route("/agent", agent)

export const GET = handle(app)
export const POST = handle(app)
export const DELETE = handle(app)
export const PATCH = handle(app)

export type AppType = typeof routes
