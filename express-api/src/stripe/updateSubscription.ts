import { Request, Response } from "express"

export default async function updateSubscription(req: Request, res: Response) {
  console.log("Stripe webhook received")
  res.status(200).send("Subscription updated")
}
