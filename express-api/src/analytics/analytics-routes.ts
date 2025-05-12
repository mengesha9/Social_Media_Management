import { Router } from "express"
import updateMetricRoute from "./routes/update-metric"
import updateTableRoute from "./routes/update-table"

const router = Router()

// Mount the update-table route under /update-table
router.use("/update-table", updateTableRoute)
router.use("/update-metric", updateMetricRoute)

export default router
