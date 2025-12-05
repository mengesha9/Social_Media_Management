import { flowgladServer } from "@/lib/flowglad"
import { createAppRouterRouteHandler } from "@flowglad/nextjs/server"

const routeHandler = createAppRouterRouteHandler(flowgladServer)

export { routeHandler as GET, routeHandler as POST }
