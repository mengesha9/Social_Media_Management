import { Router } from "express"
import deleteSubscription from "./deleteSubscription"
import updateSubscription from "./updateSubscription"
import createSubscription from "./createSubscription"

const stripeRouter = Router()

stripeRouter.post("/create", createSubscription)
stripeRouter.post("/update", updateSubscription)
stripeRouter.post("/delete", deleteSubscription)

export default stripeRouter
