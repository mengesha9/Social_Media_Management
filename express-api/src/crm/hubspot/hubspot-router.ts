import { Router } from "express";

const router = Router();

router.post("/hubspot/webhook", async (req, res) => {
  console.log("Hubspot webhook received")
  console.log(req.body)
  res.status(200).json({ message: "Hubspot webhook received" })
})

export default router