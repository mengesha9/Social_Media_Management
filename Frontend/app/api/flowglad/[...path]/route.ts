"use server"

import { flowgladServer } from "@/flowglad"
import { createAppRouterRouteHandler } from "@flowglad/nextjs/server"

const routeHandler = createAppRouterRouteHandler(flowgladServer)

export { routeHandler as GET, routeHandler as POST }
