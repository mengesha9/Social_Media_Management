import { Router } from "express"
import generateImage from "./generateImage"

const router = Router()

router.post("/generate", generateImage)

export default router
