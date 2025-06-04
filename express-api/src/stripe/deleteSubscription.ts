import { Request, Response } from "express"

export default async function deleteSubscription(req: Request, res: Response) {
  console.log("Stripe webhook received")
  res.status(200).send("Subscription deleted")
}
