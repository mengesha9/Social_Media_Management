"use server"

import checkIsAdmin from "@/fetches/checkIsAdmin"
import { handleCRMError, transformContactsForClient } from "@/lib/crm-utils"
import type { CRMContactsFilters, CRMContactsPagination, CRMContactsResponse } from "@/types/crm"
import { and, asc, crmContactsTable, db, desc, eq, ilike, or, sql } from "@squib/db"

export async function getCRMContactsClient(
  filters: CRMContactsFilters = {},
  pagination: CRMContactsPagination = {},
): Promise<CRMContactsResponse> {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      return {
        data: null,
        error: "Unauthorized - Admin access required",
        total: 0,
      }
    }

    const { search, lifecycleStage, leadSource, companyId } = filters

    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = pagination

    const offset = (page - 1) * limit

    // Build where conditions
    const conditions = []

    if (search) {
      conditions.push(
        or(
          ilike(crmContactsTable.firstName, `%${search}%`),
          ilike(crmContactsTable.lastName, `%${search}%`),
          ilike(crmContactsTable.email, `%${search}%`),
        ),
      )
    }

    if (lifecycleStage) {
      conditions.push(
        eq(
          crmContactsTable.lifecycleStage,
          lifecycleStage as
            | "lead"
            | "customer"
            | "other"
            | "future"
            | "demo"
            | "networking"
            | "internal"
            | "hiring"
            | "quickchat"
            | "discover"
            | "catchall",
        ),
      )
    }

    if (leadSource) {
      conditions.push(eq(crmContactsTable.leadSource, leadSource))
    }

    if (companyId) {
      conditions.push(eq(crmContactsTable.companyId, companyId))
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    // Get total count
    const totalResult = await db
      .select({ count: sql`count(*)` })
      .from(crmContactsTable)
      .where(whereClause)

    const total = Number(totalResult[0]?.count || 0)

    // Get paginated results with company data
    const sortColumn =
      sortBy === "firstName"
        ? crmContactsTable.firstName
        : sortBy === "lastName"
          ? crmContactsTable.lastName
          : sortBy === "lifecycleStage"
            ? crmContactsTable.lifecycleStage
            : sortBy === "updatedAt"
              ? crmContactsTable.updatedAt
              : crmContactsTable.createdAt

    const orderBy = sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn)

    const contacts = await db.query.crmContactsTable.findMany({
      where: whereClause,
      with: {
        company: true,
      },
      orderBy: [orderBy],
      limit,
      offset,
    })

    return {
      data: transformContactsForClient(contacts),
      error: null,
      total,
    }
  } catch (error) {
    return {
      data: null,
      error: handleCRMError(error, "fetch contacts"),
      total: 0,
    }
  }
}
