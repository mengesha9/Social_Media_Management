import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agentsTable,
  and,
  asc,
  contactLinksTable,
  crmContactsTable,
  db,
  desc,
  eq,
  inArray,
  or,
  sql,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

// Helper function to get linked contact emails for deduplication
async function getLinkedContactEmails(): Promise<Set<string>> {
  const linkedContacts = await db
    .select({
      userEmail: usersTable.email,
      contactEmail: crmContactsTable.email,
    })
    .from(contactLinksTable)
    .leftJoin(
      usersTable,
      and(
        eq(contactLinksTable.linkedContactType, "user"),
        eq(contactLinksTable.linkedContactId, usersTable.id),
      ),
    )
    .leftJoin(
      crmContactsTable,
      or(
        and(
          eq(contactLinksTable.primaryContactType, "crm"),
          eq(contactLinksTable.primaryContactId, crmContactsTable.id),
        ),
        and(
          eq(contactLinksTable.linkedContactType, "crm"),
          eq(contactLinksTable.linkedContactId, crmContactsTable.id),
        ),
      ),
    )
    .where(and(sql`${usersTable.email} IS NOT NULL`, sql`${crmContactsTable.email} IS NOT NULL`))

  return new Set(
    linkedContacts
      .map((link) => link.contactEmail)
      .filter((email): email is string => Boolean(email)),
  )
}

// Helper function to build CRM contact query with fullName
function buildCrmContactQuery(
  lifecycleStage:
    | "customer"
    | "churned_customer"
    | "paused_customer"
    | "lost_contact"
    | "active"
    | "trial"
    | "standard"
    | "pro",
  additionalFields?: Record<string, any>,
) {
  const baseFields = {
    id: crmContactsTable.id,
    email: crmContactsTable.email,
    fullName: sql<string>`COALESCE(
      NULLIF(TRIM(CONCAT(${crmContactsTable.firstName}, ' ', ${crmContactsTable.lastName})), ''),
      ${crmContactsTable.email}
    )`.as("fullName"),
    firstName: crmContactsTable.firstName,
    lastName: crmContactsTable.lastName,
    lifecycleStage: crmContactsTable.lifecycleStage,
    createdAt: crmContactsTable.createdAt,
    updatedAt: crmContactsTable.updatedAt,
    customerType: sql<string>`'contact'`.as("customerType"),
    ...additionalFields,
  }

  return db
    .select(baseFields)
    .from(crmContactsTable)
    .where(eq(crmContactsTable.lifecycleStage, lifecycleStage as any))
}

// Helper function to apply sorting to CRM queries
function applySorting(query: any, sortBy: string, sortOrder: string) {
  const sortColumn =
    sortBy === "fullName"
      ? sql`COALESCE(NULLIF(TRIM(CONCAT(${crmContactsTable.firstName}, ' ', ${crmContactsTable.lastName})), ''), ${crmContactsTable.email})`
      : sortBy === "email"
        ? crmContactsTable.email
        : sortBy === "updatedAt"
          ? crmContactsTable.updatedAt
          : crmContactsTable.createdAt

  return query.orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
}

// Helper function to transform customer data
function transformCustomerData(customer: any, includeTrialExpired = false) {
  const baseTransform = {
    ...customer,
    displayName: customer.fullName || customer.email,
  }

  if (includeTrialExpired && customer.plan === "trial") {
    return {
      ...baseTransform,
      isTrialExpired: customer.trialEndsAt && new Date(customer.trialEndsAt) < new Date(),
    }
  }

  return baseTransform
}

// Helper function to sort customers in memory
function sortCustomers(customers: any[], sortBy: string, sortOrder: string) {
  return customers.sort((a, b) => {
    let compareValue = 0

    switch (sortBy) {
      case "fullName":
        compareValue = (a.fullName || "").localeCompare(b.fullName || "")
        break
      case "email":
        compareValue = a.email.localeCompare(b.email)
        break
      case "plan":
        compareValue = (a.plan || "").localeCompare(b.plan || "")
        break
      default:
        compareValue = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    }

    return sortOrder === "asc" ? compareValue : -compareValue
  })
}

// Helper function to filter out linked CRM contacts
function filterUnlinkedContacts(contacts: any[], linkedCrmEmails: Set<string>) {
  return contacts.filter((contact) => !linkedCrmEmails.has(contact.email))
}

export async function GET(request: NextRequest) {
  try {
    // Get user info for logging
    const { data: user } = await getUserInfo().catch(() => ({ data: null }))

    // Check if user is admin
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      logger.warn("Unauthorized CRM dashboard access attempt", {
        endpoint: "/api/admin/crm/dashboard/customers",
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

    const { searchParams } = new URL(request.url)

    // Parse filters
    const segment = searchParams.get("segment") || undefined // active, churned, paused, historical or lost

    // Parse pagination
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "25")
    const sortBy = searchParams.get("sortBy") || "createdAt"
    const sortOrder = searchParams.get("sortOrder") || "desc"

    const offset = (page - 1) * limit

    let data = []
    let total = 0

    switch (segment) {
      case "free": {
        // Free users: Users with plan = 'free'
        const whereClause = eq(usersTable.plan, "free")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(usersTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        const sortColumn =
          sortBy === "fullName"
            ? usersTable.fullName
            : sortBy === "email"
              ? usersTable.email
              : sortBy === "plan"
                ? usersTable.plan
                : usersTable.createdAt

        const users = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            customerType: sql<string>`'user'`.as("customerType"),
          })
          .from(usersTable)
          .where(whereClause)
          .orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
          .limit(limit)
          .offset(offset)

        data = users.map((user) => transformCustomerData(user))
        break
      }

      case "pro": {
        // Pro users: Users with plan = 'pro'
        const whereClause = eq(usersTable.plan, "pro")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(usersTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        const sortColumn =
          sortBy === "fullName"
            ? usersTable.fullName
            : sortBy === "email"
              ? usersTable.email
              : sortBy === "plan"
                ? usersTable.plan
                : usersTable.createdAt

        const users = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            customerType: sql<string>`'user'`.as("customerType"),
          })
          .from(usersTable)
          .where(whereClause)
          .orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
          .limit(limit)
          .offset(offset)

        data = users.map((user) => transformCustomerData(user))
        break
      }

      case "trial": {
        // Trial users: Users with plan = 'trial'
        const whereClause = eq(usersTable.plan, "trial")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(usersTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        const sortColumn =
          sortBy === "fullName"
            ? usersTable.fullName
            : sortBy === "email"
              ? usersTable.email
              : sortBy === "plan"
                ? usersTable.plan
                : usersTable.createdAt

        const users = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            trialStartedAt: usersTable.trialStartedAt,
            trialEndsAt: usersTable.trialEndsAt,
            customerType: sql<string>`'user'`.as("customerType"),
          })
          .from(usersTable)
          .where(whereClause)
          .orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
          .limit(limit)
          .offset(offset)

        data = users.map((user) => transformCustomerData(user, true))
        break
      }

      case "active": {
        // Active customers: Users with trial, standard, or pro plans + CRM contacts with lifecycleStage = 'customer'

        const linkedCrmEmails = await getLinkedContactEmails()

        // Get active users
        const activeUsers = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            trialStartedAt: usersTable.trialStartedAt,
            trialEndsAt: usersTable.trialEndsAt,
            billingInterval: usersTable.billingInterval,
            customerType: sql<string>`'user'`.as("customerType"),
          })
          .from(usersTable)
          .where(inArray(usersTable.plan, ["trial", "standard", "pro"]))

        // Get active CRM customers
        const activeCrmCustomers = await buildCrmContactQuery("customer", {
          plan: sql<string>`NULL`.as("plan"),
          trialStartedAt: sql<string>`NULL`.as("trialStartedAt"),
          trialEndsAt: sql<string>`NULL`.as("trialEndsAt"),
          billingInterval: sql<string>`NULL`.as("billingInterval"),
        })

        // Filter out linked CRM contacts to avoid duplicates
        const unlinkedActiveCrmCustomers = filterUnlinkedContacts(
          activeCrmCustomers,
          linkedCrmEmails,
        )

        // Combine users and unlinked CRM customers
        const allActiveCustomers = [...activeUsers, ...unlinkedActiveCrmCustomers]

        // Sort the combined list
        const sortedCustomers = sortCustomers(allActiveCustomers, sortBy, sortOrder)

        // Apply pagination
        total = sortedCustomers.length
        const paginatedCustomers = sortedCustomers.slice(offset, offset + limit)

        // Transform data
        data = paginatedCustomers.map((customer) => transformCustomerData(customer, true))
        break
      }

      case "churned": {
        // Churned customers: CRM contacts with lifecycleStage = 'churned_customer'
        const whereClause = eq(crmContactsTable.lifecycleStage, "churned_customer")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(crmContactsTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        let query = buildCrmContactQuery("churned_customer")
        query = applySorting(query, sortBy, sortOrder)
        query.limit(limit)
        query.offset(offset)

        const contacts = await query

        // Transform data
        data = contacts.map((contact) => transformCustomerData({ ...contact, plan: null }))
        break
      }

      case "paused": {
        // Paused customers: CRM contacts with lifecycleStage = 'paused_customer'
        const whereClause = eq(crmContactsTable.lifecycleStage, "paused_customer")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(crmContactsTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        let query = buildCrmContactQuery("paused_customer")
        query = applySorting(query, sortBy, sortOrder)
        query.limit(limit)
        query.offset(offset)

        const contacts = await query

        // Transform data
        data = contacts.map((contact) => transformCustomerData({ ...contact, plan: null }))
        break
      }

      case "lost": {
        // Lost contacts: CRM contacts with lifecycleStage = 'lost_contact'
        const whereClause = eq(crmContactsTable.lifecycleStage, "lost_contact" as any)

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(crmContactsTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        let query = buildCrmContactQuery("lost_contact")
        query = applySorting(query, sortBy, sortOrder)
        query.limit(limit)
        query.offset(offset)

        const contacts = await query

        // Transform data
        data = contacts.map((contact) => transformCustomerData({ ...contact, plan: null }))
        break
      }

      case "historical": {
        // Historical customers: Active customers + Churned customers + Paused customers (with deduplication)

        const linkedCrmEmails = await getLinkedContactEmails()

        // Get active customers (users with trial, standard, or pro plans)
        const activeUsers = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            customerType: sql<string>`'user'`.as("customerType"),
            status: sql<string>`'active'`.as("status"),
          })
          .from(usersTable)
          .where(inArray(usersTable.plan, ["trial", "standard", "pro"]))

        // Get active CRM customers (CRM contacts with lifecycleStage = 'customer')
        const activeCrmCustomers = await buildCrmContactQuery("customer", {
          plan: sql<string>`NULL`.as("plan"),
          status: sql<string>`'active'`.as("status"),
        })

        // Get churned customers (CRM contacts with lifecycleStage = 'churned_customer')
        const churnedContacts = await buildCrmContactQuery("churned_customer", {
          plan: sql<string>`NULL`.as("plan"),
          status: sql<string>`'churned'`.as("status"),
        })

        // Get paused customers (CRM contacts with lifecycleStage = 'paused_customer')
        const pausedContacts = await buildCrmContactQuery("paused_customer", {
          plan: sql<string>`NULL`.as("plan"),
          status: sql<string>`'paused'`.as("status"),
        })

        // Filter out linked CRM contacts to avoid duplicates
        const unlinkedActiveCrmCustomers = filterUnlinkedContacts(
          activeCrmCustomers,
          linkedCrmEmails,
        )
        const unlinkedChurnedContacts = filterUnlinkedContacts(churnedContacts, linkedCrmEmails)
        const unlinkedPausedContacts = filterUnlinkedContacts(pausedContacts, linkedCrmEmails)

        // Combine active users, active CRM customers, churned, and paused customers
        const allCustomers = [
          ...activeUsers,
          ...unlinkedActiveCrmCustomers,
          ...unlinkedChurnedContacts,
          ...unlinkedPausedContacts,
        ]

        // Sort the combined list
        const sortedCustomers = sortCustomers(allCustomers, sortBy, sortOrder)

        // Apply pagination
        total = sortedCustomers.length
        data = sortedCustomers
          .slice(offset, offset + limit)
          .map((customer) => transformCustomerData(customer))
        break
      }

      case "standard": {
        // Standard users: Users with plan = 'standard'
        const whereClause = eq(usersTable.plan, "standard")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(usersTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        const sortColumn =
          sortBy === "fullName"
            ? usersTable.fullName
            : sortBy === "email"
              ? usersTable.email
              : sortBy === "plan"
                ? usersTable.plan
                : usersTable.createdAt

        const users = await db
          .select({
            id: usersTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            plan: usersTable.plan,
            createdAt: usersTable.createdAt,
            customerType: sql<string>`'user'`.as("customerType"),
          })
          .from(usersTable)
          .where(whereClause)
          .orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
          .limit(limit)
          .offset(offset)

        data = users.map((user) => transformCustomerData(user))
        break
      }

      case "running": {
        // Running agents: Agents that are currently running
        const whereClause = eq(agentsTable.status, "running")

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(agentsTable)
          .where(whereClause)

        total = Number(totalResult[0]?.count || 0)

        // Get paginated results
        const sortColumn =
          sortBy === "fullName"
            ? usersTable.fullName
            : sortBy === "email"
              ? usersTable.email
              : sortBy === "agentName"
                ? agentsTable.name
                : agentsTable.createdAt

        const agents = await db
          .select({
            id: agentsTable.id,
            email: usersTable.email,
            fullName: usersTable.fullName,
            agentName: agentsTable.name,
            status: agentsTable.status,
            createdAt: agentsTable.createdAt,
            customerType: sql<string>`'agent'`.as("customerType"),
          })
          .from(agentsTable)
          .leftJoin(usersTable, eq(agentsTable.userId, usersTable.id))
          .where(whereClause)
          .orderBy(sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn))
          .limit(limit)
          .offset(offset)

        // Transform data
        data = agents.map((agent) => transformCustomerData(agent))
        break
      }

      default:
        return NextResponse.json(
          {
            success: false,
            error: "Invalid segment specified",
            data: null,
            total: 0,
          },
          { status: 400 },
        )
    }

    return NextResponse.json({
      success: true,
      data,
      total,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

    logger.error("Error fetching CRM dashboard customers", {
      endpoint: "/api/admin/crm/dashboard/customers",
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
        error: "Failed to fetch dashboard customers",
        data: null,
        total: 0,
      },
      { status: 500 },
    )
  }
}
