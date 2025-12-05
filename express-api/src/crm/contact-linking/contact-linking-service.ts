import {
  ContactLink,
  contactLinksTable,
  ContactType,
  crmActivitiesTable,
  crmContactsTable,
  db,
  inboundContactTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { and, desc, eq, inArray, or, sql } from "drizzle-orm"

interface SearchResult {
  id: string
  type: ContactType
  email: string
  name: string
  additionalInfo?: string
}

interface UnifiedContactGroup {
  linkedContacts: {
    crmContacts: Array<{
      id: string
      email: string
      firstName: string | null
      lastName: string | null
      jobTitle: string | null
      lifecycleStage: string | null
    }>
    platformUsers: Array<{
      id: string
      email: string
      fullName: string
      plan: string
      trialStartedAt: Date | null
      trialEndsAt: Date | null
      createdAt: Date
    }>
    inboundContacts: Array<{
      id: string
      email: string
      name: string | null
      message: string | null
      createdAt: Date
    }>
  }
  linkHistory: ContactLink[]
  totalActivities: number
}

interface LinkContactsRequest {
  primaryContact: { type: ContactType; id: string }
  contactsToLink: Array<{ type: ContactType; id: string }>
  adminUserId: string
  notes?: string
}

export class ContactLinkingService {
  /**
   * Search across all contact types
   */
  async searchAllContactTypes(query: string, limit: number = 20): Promise<SearchResult[]> {
    if (!query || query.trim().length < 2) {
      return []
    }

    const searchTerm = `%${query.trim()}%`
    const results: SearchResult[] = []

    try {
      // Search CRM contacts
      const crmContacts = await db.query.crmContactsTable.findMany({
        where: or(
          sql`lower(${crmContactsTable.firstName}) LIKE lower(${searchTerm})`,
          sql`lower(${crmContactsTable.lastName}) LIKE lower(${searchTerm})`,
          sql`lower(${crmContactsTable.email}) LIKE lower(${searchTerm})`,
        ),
        with: {
          company: true,
        },
        limit: Math.ceil(limit / 3),
      })

      crmContacts.forEach((contact) => {
        results.push({
          id: contact.id,
          type: "crm",
          email: contact.email,
          name: `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email,
          additionalInfo: contact.lifecycleStage || undefined,
        })
      })

      // Search Platform Users
      const platformUsers = await db.query.usersTable.findMany({
        where: or(
          sql`lower(${usersTable.fullName}) LIKE lower(${searchTerm})`,
          sql`lower(${usersTable.email}) LIKE lower(${searchTerm})`,
        ),
        limit: Math.ceil(limit / 3),
      })

      platformUsers.forEach((user) => {
        results.push({
          id: user.id,
          type: "user",
          email: user.email,
          name: user.fullName,
          additionalInfo: `${user.plan} plan`,
        })
      })

      // Search Inbound Contacts
      const inboundContacts = await db.query.inboundContactTable.findMany({
        where: or(
          sql`lower(${inboundContactTable.name}) LIKE lower(${searchTerm})`,
          sql`lower(${inboundContactTable.email}) LIKE lower(${searchTerm})`,
        ),
        limit: Math.ceil(limit / 3),
      })

      inboundContacts.forEach((contact) => {
        results.push({
          id: contact.id,
          type: "inbound",
          email: contact.email,
          name: contact.name || contact.email,
          additionalInfo: "Inbound inquiry",
        })
      })

      // Sort by relevance (exact email matches first, then name matches)
      return results
        .sort((a, b) => {
          const queryLower = query.toLowerCase()
          const aEmailExact = a.email.toLowerCase() === queryLower
          const bEmailExact = b.email.toLowerCase() === queryLower

          if (aEmailExact && !bEmailExact) return -1
          if (!aEmailExact && bEmailExact) return 1

          const aEmailMatch = a.email.toLowerCase().includes(queryLower)
          const bEmailMatch = b.email.toLowerCase().includes(queryLower)

          if (aEmailMatch && !bEmailMatch) return -1
          if (!aEmailMatch && bEmailMatch) return 1

          return a.name.localeCompare(b.name)
        })
        .slice(0, limit)
    } catch (error) {
      logger.error("Error searching contacts:", error)
      return []
    }
  }

  /**
   * Manually link contacts
   */
  async linkContacts({
    primaryContact,
    contactsToLink,
    adminUserId,
    notes,
  }: LinkContactsRequest): Promise<{ success: boolean; linksCreated: number; errors: string[] }> {
    const errors: string[] = []
    let linksCreated = 0

    try {
      // Validate primary contact exists
      const primaryExists = await this.validateContactExists(primaryContact.type, primaryContact.id)
      if (!primaryExists) {
        throw new Error(`Primary contact not found: ${primaryContact.type}:${primaryContact.id}`)
      }

      // Validate all contacts to link exist
      for (const contact of contactsToLink) {
        const exists = await this.validateContactExists(contact.type, contact.id)
        if (!exists) {
          errors.push(`Contact not found: ${contact.type}:${contact.id}`)
          continue
        }

        // Check if link already exists
        const existingLink = await this.checkLinkExists(primaryContact, contact)
        if (existingLink) {
          errors.push(
            `Link already exists between ${primaryContact.type}:${primaryContact.id} and ${contact.type}:${contact.id}`,
          )
          continue
        }

        // Create the link
        try {
          await db.insert(contactLinksTable).values({
            primaryContactType: primaryContact.type,
            primaryContactId: primaryContact.id,
            linkedContactType: contact.type,
            linkedContactId: contact.id,
            createdBy: adminUserId,
            notes: notes || null,
          })

          linksCreated++
          logger.info(
            `Created contact link: ${primaryContact.type}:${primaryContact.id} -> ${contact.type}:${contact.id}`,
          )
        } catch (error) {
          errors.push(
            `Failed to create link to ${contact.type}:${contact.id}: ${error instanceof Error ? error.message : "Unknown error"}`,
          )
        }
      }

      return {
        success: errors.length === 0,
        linksCreated,
        errors,
      }
    } catch (error) {
      logger.error("Error linking contacts:", error)
      return {
        success: false,
        linksCreated,
        errors: [...errors, error instanceof Error ? error.message : "Unknown error"],
      }
    }
  }

  /**
   * Get unified view of linked contact group
   */
  async getLinkedContactGroup(
    contactType: ContactType,
    contactId: string,
  ): Promise<UnifiedContactGroup> {
    try {
      // Get all links involving this contact
      const links = await db.query.contactLinksTable.findMany({
        where: or(
          and(
            eq(contactLinksTable.primaryContactType, contactType),
            eq(contactLinksTable.primaryContactId, contactId),
          ),
          and(
            eq(contactLinksTable.linkedContactType, contactType),
            eq(contactLinksTable.linkedContactId, contactId),
          ),
        ),
        with: {
          createdByUser: true,
        },
        orderBy: desc(contactLinksTable.createdAt),
      })

      // Collect all unique contact IDs from the links
      const contactIds = new Set<string>()
      contactIds.add(`${contactType}:${contactId}`) // Include the original contact

      links.forEach((link) => {
        contactIds.add(`${link.primaryContactType}:${link.primaryContactId}`)
        contactIds.add(`${link.linkedContactType}:${link.linkedContactId}`)
      })

      // Separate contact IDs by type
      const crmContactIds: string[] = []
      const userContactIds: string[] = []
      const inboundContactIds: string[] = []

      Array.from(contactIds).forEach((id) => {
        const [type, uuid] = id.split(":")
        switch (type) {
          case "crm":
            crmContactIds.push(uuid)
            break
          case "user":
            userContactIds.push(uuid)
            break
          case "inbound":
            inboundContactIds.push(uuid)
            break
        }
      })

      // Fetch contact data by type
      const [crmContacts, platformUsers, inboundContacts] = await Promise.all([
        crmContactIds.length > 0
          ? db.query.crmContactsTable.findMany({
              where: inArray(crmContactsTable.id, crmContactIds),
            })
          : [],
        userContactIds.length > 0
          ? db.query.usersTable.findMany({
              where: inArray(usersTable.id, userContactIds),
            })
          : [],
        inboundContactIds.length > 0
          ? db.query.inboundContactTable.findMany({
              where: inArray(inboundContactTable.id, inboundContactIds),
            })
          : [],
      ])

      // Get activity count (simplified for now)
      const totalActivities =
        crmContacts.length > 0 ? await this.getActivityCountForContacts(crmContactIds) : 0

      return {
        linkedContacts: {
          crmContacts: crmContacts.map((contact) => ({
            id: contact.id,
            email: contact.email,
            firstName: contact.firstName,
            lastName: contact.lastName,
            jobTitle: contact.jobTitle,
            lifecycleStage: contact.lifecycleStage,
          })),
          platformUsers: platformUsers.map((user) => ({
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            plan: user.plan,
            trialStartedAt: user.trialStartedAt,
            trialEndsAt: user.trialEndsAt,
            createdAt: user.createdAt,
          })),
          inboundContacts: inboundContacts.map((contact) => ({
            id: contact.id,
            email: contact.email,
            name: contact.name,
            message: contact.message,
            createdAt: contact.createdAt,
          })),
        },
        linkHistory: links,
        totalActivities,
      }
    } catch (error) {
      logger.error("Error getting linked contact group:", error)
      throw error
    }
  }

  /**
   * Remove a contact link
   */
  async unlinkContacts(
    linkId: string,
    adminUserId: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const link = await db.query.contactLinksTable.findFirst({
        where: eq(contactLinksTable.id, linkId),
      })

      if (!link) {
        return { success: false, error: "Link not found" }
      }

      await db.delete(contactLinksTable).where(eq(contactLinksTable.id, linkId))

      logger.info(
        `Unlinked contacts: ${link.primaryContactType}:${link.primaryContactId} -> ${link.linkedContactType}:${link.linkedContactId} by ${adminUserId}`,
      )

      return { success: true }
    } catch (error) {
      logger.error("Error unlinking contacts:", error)
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Get link history for audit trail
   */
  async getLinkHistory(limit: number = 50): Promise<ContactLink[]> {
    try {
      return await db.query.contactLinksTable.findMany({
        with: {
          createdByUser: true,
        },
        orderBy: desc(contactLinksTable.createdAt),
        limit,
      })
    } catch (error) {
      logger.error("Error getting link history:", error)
      return []
    }
  }

  // Private helper methods

  private async validateContactExists(type: ContactType, id: string): Promise<boolean> {
    try {
      switch (type) {
        case "crm":
          const crmContact = await db.query.crmContactsTable.findFirst({
            where: eq(crmContactsTable.id, id),
          })
          return !!crmContact

        case "user":
          const user = await db.query.usersTable.findFirst({
            where: eq(usersTable.id, id),
          })
          return !!user

        case "inbound":
          const inboundContact = await db.query.inboundContactTable.findFirst({
            where: eq(inboundContactTable.id, id),
          })
          return !!inboundContact

        default:
          return false
      }
    } catch (error) {
      logger.error(`Error validating contact existence: ${type}:${id}`, error)
      return false
    }
  }

  private async checkLinkExists(
    primaryContact: { type: ContactType; id: string },
    linkedContact: { type: ContactType; id: string },
  ): Promise<boolean> {
    try {
      const existingLink = await db.query.contactLinksTable.findFirst({
        where: or(
          and(
            eq(contactLinksTable.primaryContactType, primaryContact.type),
            eq(contactLinksTable.primaryContactId, primaryContact.id),
            eq(contactLinksTable.linkedContactType, linkedContact.type),
            eq(contactLinksTable.linkedContactId, linkedContact.id),
          ),
          and(
            eq(contactLinksTable.primaryContactType, linkedContact.type),
            eq(contactLinksTable.primaryContactId, linkedContact.id),
            eq(contactLinksTable.linkedContactType, primaryContact.type),
            eq(contactLinksTable.linkedContactId, primaryContact.id),
          ),
        ),
      })

      return !!existingLink
    } catch (error) {
      logger.error("Error checking if link exists:", error)
      return false
    }
  }

  private async getActivityCountForContacts(contactIds: string[]): Promise<number> {
    try {
      if (contactIds.length === 0) {
        return 0
      }

      // Count CRM activities for the linked CRM contacts
      const result = await db
        .select({ count: sql<number>`count(*)` })
        .from(crmActivitiesTable)
        .where(inArray(crmActivitiesTable.contactId, contactIds))

      return Number(result[0]?.count || 0)
    } catch (error) {
      logger.error("Error getting activity count:", error)
      return 0
    }
  }
}
