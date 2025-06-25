"use server"

import { businessesTable, db, processTable, usersTable } from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"
import { getSignedUrlsForFiles } from "../../../lib/supabase/storage"

export const fetchProcessInformation = async (
  processId: string
): Promise<{
  data: {
    process: InferSelectModel<typeof processTable> | null
    user: InferSelectModel<typeof usersTable> | null
    businessGoals: InferSelectModel<typeof businessesTable> | null
  } | null
  error: string | null
}> => {
  try {
    // First fetch the process using the processId
    const process = await db.query.processTable.findFirst({
      where: eq(processTable.id, processId),
    })

    if (!process) {
      return { data: null, error: "Process sheet not found" }
    }

    // Then fetch user and business goals using the foreign keys from the process
    const [user, businessGoals] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, process.userId),
      }),
      process.businessId
        ? db.query.businessesTable.findFirst({
            where: eq(businessesTable.id, process.businessId),
          })
        : null,
    ])

    if (!user) {
      return { data: null, error: "User not found" }
    }

    // Generate signed URLs for inspiration files if they exist
    let updatedBusinessGoals = businessGoals
    if (
      businessGoals?.inspirationFiles &&
      businessGoals.inspirationFiles.length > 0
    ) {
      const filePaths = businessGoals.inspirationFiles.map(file => 
        typeof file === 'string' ? file : file.path
      );
      
      const { signedUrls, errors } = await getSignedUrlsForFiles(
        filePaths
      )

      if (errors.length > 0) {
        console.warn("Some signed URLs failed to generate:", errors)
      }

      // Create new BusinessFile objects with updated paths
      const updatedFiles = businessGoals.inspirationFiles.map((file, index) => {
        if (typeof file === 'string') {
          return { name: 'unknown', path: signedUrls[index], size: 0 };
        }
        return { ...file, path: signedUrls[index] || file.path };
      });

      updatedBusinessGoals = {
        ...businessGoals,
        inspirationFiles: updatedFiles,
      }
    }

    return {
      data: {
        process,
        user,
        businessGoals: updatedBusinessGoals || null,
      },
      error: null,
    }
  } catch (error) {
    console.error("Failed to fetch process information:", error)
    return { data: null, error: "Failed to fetch process information" }
  }
}
