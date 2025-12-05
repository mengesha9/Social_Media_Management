import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import {
  and,
  asc,
  crmContactsTable,
  db,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    // Get user info for logging
    const { data: user } = await getUserInfo().catch(() => ({ data: null }))

    // Check if user is admin
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      logger.warn("Unauthorized CRM contacts access attempt", {
        endpoint: "/api/admin/crm/contacts",
        method: "GET",
        userId: user?.id || "unknown",
        userEmail: user?.email || "unknown",
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized - Admin access required",
          data: null,
          total: 0,
        },
        { status: 403 },
      )
    }

    // Get session for agent-api authentication
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
          data: null,
          total: 0,
        },
        { status: 401 },
      )
    }
    const { searchParams } = new URL(request.url)

    // Check if this is a unified search request
    const unifiedQuery = searchParams.get("q")
    if (unifiedQuery) {
      const limit = searchParams.get("limit") || "20"

      // Forward to agent-api which will proxy to express-api
      const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
      if (!agentApiUrl) {
        return NextResponse.json(
          {
            success: false,
            error: "Server configuration error",
          },
          { status: 500 },
        )
      }

      const apiResponse = await fetch(
        `${agentApiUrl}/crm/contacts/search?q=${encodeURIComponent(unifiedQuery)}&limit=${limit}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
        },
      )

      // Try to parse response, handling both JSON and non-JSON responses
      let data
      const contentType = apiResponse.headers.get("content-type")

      if (contentType && contentType.includes("application/json")) {
        data = await apiResponse.json()
      } else {
        // If not JSON, read as text
        const text = await apiResponse.text()
        console.error(
          `Non-JSON response from agent-api for contacts search (status ${apiResponse.status}):`,
          text,
        )

        // For 404, the agent-api might not have the route configured
        if (apiResponse.status === 404) {
          console.error(
            "Agent-API returned 404 - route might not be configured for /crm/contacts/search",
          )
        }

        data = {
          success: false,
          error:
            apiResponse.status === 404
              ? "Search endpoint not found - agent-api routing may need configuration"
              : "Invalid response from server",
          details: text,
          status: apiResponse.status,
        }
      }

      if (!apiResponse.ok) {
        return NextResponse.json(data, { status: apiResponse.status })
      }

      return NextResponse.json(data)
    }

    // Parse filters for regular CRM contact listing
    const search = searchParams.get("search") || undefined
    const lifecycleStage = searchParams.get("lifecycleStage") || undefined
    const leadSource = searchParams.get("leadSource") || undefined
    const companyId = searchParams.get("companyId") || undefined
    const includeUsers = searchParams.get("includeUsers") === "true"
    const hasUser = searchParams.get("hasUser") || undefined // "true", "false", or undefined for all

    // Parse pagination
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const sortBy = searchParams.get("sortBy") || "createdAt"
    const sortOrder = searchParams.get("sortOrder") || "desc"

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
      // Handle comma-separated lifecycle stages for filtering multiple types
      if (lifecycleStage.includes(",")) {
        const stages = lifecycleStage.split(",").map((s) => s.trim())
        conditions.push(inArray(crmContactsTable.lifecycleStage, stages as any))
      } else {
        conditions.push(eq(crmContactsTable.lifecycleStage, lifecycleStage as any))
      }
    }

    if (leadSource) {
      conditions.push(eq(crmContactsTable.leadSource, leadSource))
    }

    if (companyId) {
      conditions.push(eq(crmContactsTable.companyId, companyId))
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    // If includeUsers is true, use a different query with user join
    if (includeUsers) {
      // Get total count with join
      const countQuery = db
        .select({ count: sql`count(DISTINCT ${crmContactsTable.id})` })
        .from(crmContactsTable)
        .leftJoin(usersTable, eq(crmContactsTable.email, usersTable.email))

      // Apply filters
      if (hasUser === "true") {
        countQuery.where(and(whereClause, sql`${usersTable.id} IS NOT NULL`))
      } else if (hasUser === "false") {
        countQuery.where(and(whereClause, sql`${usersTable.id} IS NULL`))
      } else if (whereClause) {
        countQuery.where(whereClause)
      }

      const totalResult = await countQuery
      const total = Number(totalResult[0]?.count || 0)

      // Build main query with joins
      const query = db
        .select({
          // CRM Contact fields
          id: crmContactsTable.id,
          hubspotId: crmContactsTable.hubspotId,
          email: crmContactsTable.email,
          firstName: crmContactsTable.firstName,
          lastName: crmContactsTable.lastName,
          phone: crmContactsTable.phone,
          jobTitle: crmContactsTable.jobTitle,
          lifecycleStage: crmContactsTable.lifecycleStage,
          leadSource: crmContactsTable.leadSource,
          hubspotScore: crmContactsTable.hubspotScore,
          website: crmContactsTable.website,
          linkedinUrl: crmContactsTable.linkedinUrl,
          twitterUrl: crmContactsTable.twitterUrl,
          address: crmContactsTable.address,
          city: crmContactsTable.city,
          state: crmContactsTable.state,
          country: crmContactsTable.country,
          postalCode: crmContactsTable.postalCode,
          customProperties: crmContactsTable.customProperties,
          hubspotCreatedAt: crmContactsTable.hubspotCreatedAt,
          hubspotUpdatedAt: crmContactsTable.hubspotUpdatedAt,
          lastSyncedAt: crmContactsTable.lastSyncedAt,
          createdAt: crmContactsTable.createdAt,
          updatedAt: crmContactsTable.updatedAt,
          companyId: crmContactsTable.companyId,
          // User fields (will be null if no matching user)
          userId: usersTable.id,
          userFullName: usersTable.fullName,
          userCreatedAt: usersTable.createdAt,
          userPlan: usersTable.plan,
        })
        .from(crmContactsTable)
        .leftJoin(usersTable, eq(crmContactsTable.email, usersTable.email))

      // Apply filters
      if (hasUser === "true") {
        query.where(and(whereClause, sql`${usersTable.id} IS NOT NULL`))
      } else if (hasUser === "false") {
        query.where(and(whereClause, sql`${usersTable.id} IS NULL`))
      } else if (whereClause) {
        query.where(whereClause)
      }

      // Apply sorting
      const sortColumn =
        sortBy === "firstName"
          ? crmContactsTable.firstName
          : sortBy === "lastName"
            ? crmContactsTable.lastName
            : sortBy === "email"
              ? crmContactsTable.email
              : sortBy === "lifecycleStage"
                ? crmContactsTable.lifecycleStage
                : sortBy === "leadSource"
                  ? crmContactsTable.leadSource
                  : sortBy === "updatedAt"
                    ? crmContactsTable.updatedAt
                    : sortBy === "userCreatedAt"
                      ? usersTable.createdAt
                      : crmContactsTable.createdAt

      const orderByClause = sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn)

      query.orderBy(orderByClause)
      query.limit(limit)
      query.offset(offset)

      const contacts = await query

      // Transform the data to include user info
      const transformedContacts = contacts.map((contact) => ({
        ...contact,
        fullName: `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email,
        hasUserAccount: !!contact.userId,
        user: contact.userId
          ? {
              id: contact.userId,
              fullName: contact.userFullName,
              createdAt: contact.userCreatedAt,
              plan: contact.userPlan,
            }
          : null,
      }))

      return NextResponse.json({
        success: true,
        data: transformedContacts,
        total,
      })
    }

    // Original query without user join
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

    return NextResponse.json({
      success: true,
      data: contacts,
      total,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

    logger.error("Error fetching CRM contacts", {
      endpoint: "/api/admin/crm/contacts",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch CRM contacts",
        data: null,
        total: 0,
      },
      { status: 500 },
    )
  }
}
