import { Router } from "express"
import generateImage from "./generateImage"
import logger from "@squib/logger"

const router = Router()


router.post("/generate", generateImage)

export default router