"use server"

import { submitAnalyticsJob } from "../analytics/submitAnalyticsJob"

export async function createAgent() {
  submitAnalyticsJob()
}
