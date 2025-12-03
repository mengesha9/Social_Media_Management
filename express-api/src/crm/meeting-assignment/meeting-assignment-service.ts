import {
  assignmentStatusEnum,
  crmContactsTable,
  db,
  MeetingAssignment,
  meetingAssignmentsTable,
  meetingsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { and, eq, inArray, sql } from "drizzle-orm"

type AssignmentStatus = (typeof assignmentStatusEnum.enumValues)[number]

interface ProcessingResult {
  success: boolean
  autoAssigned: string[]
  pendingAssignments: string[]
  errors: string[]
}

interface AssignmentResult {
  assignmentId: string
  userId: string
  email: string
}

interface User {
  id: string
  email: string
  fullName: string
}

interface Contact {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
}

interface UserOrContact {
  id: string
  email: string
  fullName: string
  type: "user" | "contact"
}

interface Meeting {
  id: string
  participantEmails: string[]
  meetingTitle: string | null
  date: string
}

export class MeetingAssignmentService {
  private internalDomains = ["@heysquib.com", "@squiblabs.ai"]

  /**
   * Process a new meeting for assignment
   * This is the main entry point when a meeting is received
   */
  async processNewMeeting(meetingId: string): Promise<ProcessingResult> {
    try {
      // Check if meeting already has assignments
      const existingAssignments = await db.query.meetingAssignmentsTable.findMany({
        where: eq(meetingAssignmentsTable.meetingId, meetingId),
      })

      if (existingAssignments.length > 0) {
        logger.info(`Meeting ${meetingId} already has assignments, skipping`)
        return {
          success: true,
          autoAssigned: [],
          pendingAssignments: [],
          errors: [],
        }
      }

      // Auto-assign the meeting
      const assignments = await this.autoAssignMeeting(meetingId)

      return {
        success: true,
        autoAssigned: assignments.map((a) => a.email),
        pendingAssignments: [],
        errors: [],
      }
    } catch (error) {
      logger.error(`Error processing meeting ${meetingId}:`, error)
      return {
        success: false,
        autoAssigned: [],
        pendingAssignments: [],
        errors: [error instanceof Error ? error.message : "Unknown error"],
      }
    }
  }

  /**
   * Auto-assign meetings to users based on email matches
   */
  async autoAssignMeeting(meetingId: string): Promise<AssignmentResult[]> {
    // Get meeting data
    const meeting = await db.query.meetingsTable.findFirst({
      where: eq(meetingsTable.id, meetingId),
    })

    if (!meeting || !meeting.participantEmails) {
      logger.warn(`Meeting ${meetingId} not found or has no participants`)
      return []
    }

    // Process all participant emails
    const allParticipantEmails = meeting.participantEmails

    if (allParticipantEmails.length === 0) {
      logger.info(`Meeting ${meetingId} has no participants`)
      return []
    }

    // Find matching users and contacts for all participants
    const matchingUsersAndContacts = await this.findUsersAndContactsByEmails(allParticipantEmails)

    // Create assignments for matched users and contacts
    const assignments: AssignmentResult[] = []
    const assignedEmails = new Set<string>()

    for (const userOrContact of matchingUsersAndContacts) {
      try {
        const assignmentValues: any = {
          meetingId,
          status: "assigned" as AssignmentStatus,
          assignmentType: "auto",
          assignedAt: new Date(),
        }

        if (userOrContact.type === "user") {
          assignmentValues.userId = userOrContact.id
        } else {
          assignmentValues.contactId = userOrContact.id
        }

        const assignment = await db
          .insert(meetingAssignmentsTable)
          .values(assignmentValues)
          .returning()

        assignments.push({
          assignmentId: assignment[0].id,
          userId: userOrContact.id,
          email: userOrContact.email,
        })

        assignedEmails.add(userOrContact.email.toLowerCase())
        logger.info(
          `Auto-assigned meeting ${meetingId} to ${userOrContact.type} ${userOrContact.email}`,
        )
      } catch (error) {
        logger.error(
          `Error assigning meeting to ${userOrContact.type} ${userOrContact.email}:`,
          error,
        )
      }
    }

    // Create pending assignment for unmatched emails
    const unmatchedEmails = allParticipantEmails.filter(
      (email) => !assignedEmails.has(email.toLowerCase()),
    )

    if (unmatchedEmails.length > 0) {
      await this.createPendingAssignment(meetingId, unmatchedEmails)
    }

    return assignments
  }

  /**
   * Filter out internal email addresses
   */
  private filterInternalEmails(emails: string[]): string[] {
    return emails.filter((email) => {
      const lowerEmail = email.toLowerCase().trim()
      return !this.internalDomains.some((domain) => lowerEmail.includes(domain))
    })
  }

  /**
   * Find users by their email addresses
   */
  private async findUsersByEmails(emails: string[]): Promise<User[]> {
    if (emails.length === 0) return []

    // Normalize emails for comparison
    const normalizedEmails = emails.map((e) => e.toLowerCase().trim())

    const users = await db.query.usersTable.findMany({
      where: inArray(sql`lower(${usersTable.email})`, normalizedEmails),
    })

    return users
  }

  /**
   * Find users and contacts by their email addresses
   */
  private async findUsersAndContactsByEmails(emails: string[]): Promise<UserOrContact[]> {
    if (emails.length === 0) return []

    // Normalize emails for comparison
    const normalizedEmails = emails.map((e) => e.toLowerCase().trim())

    // Get users from users table
    const users = await db.query.usersTable.findMany({
      where: inArray(sql`lower(${usersTable.email})`, normalizedEmails),
    })

    // Get contacts from crm_contacts table
    const contacts = await db.query.crmContactsTable.findMany({
      where: inArray(sql`lower(${crmContactsTable.email})`, normalizedEmails),
    })

    // Convert to unified format
    const usersFormatted: UserOrContact[] = users.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      type: "user" as const,
    }))

    const contactsFormatted: UserOrContact[] = contacts.map((contact) => ({
      id: contact.id,
      email: contact.email,
      fullName: `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email,
      type: "contact" as const,
    }))

    // Combine and deduplicate by email (users take precedence over contacts)
    const combined: UserOrContact[] = []
    const emailsSeen = new Set<string>()

    for (const user of usersFormatted) {
      if (!emailsSeen.has(user.email.toLowerCase())) {
        combined.push(user)
        emailsSeen.add(user.email.toLowerCase())
      }
    }

    for (const contact of contactsFormatted) {
      if (!emailsSeen.has(contact.email.toLowerCase())) {
        combined.push(contact)
        emailsSeen.add(contact.email.toLowerCase())
      }
    }

    return combined
  }

  /**
   * Create a pending assignment for manual review
   */
  async createPendingAssignment(
    meetingId: string,
    candidateEmails: string[],
  ): Promise<MeetingAssignment> {
    const assignment = await db
      .insert(meetingAssignmentsTable)
      .values({
        meetingId,
        status: "pending" as AssignmentStatus,
        candidateEmails,
      })
      .returning()

    logger.info(
      `Created pending assignment for meeting ${meetingId} with ${candidateEmails.length} candidate emails`,
    )

    return assignment[0]
  }

  /**
   * Manually assign a meeting to multiple users and/or contacts
   */
  async assignMeetingToMultipleTargets(
    assignmentId: string,
    targets: Array<{ id: string; type: "user" | "contact" }>,
    assignedBy: string,
  ): Promise<MeetingAssignment[]> {
    // First, get the pending assignment to find the meeting ID
    const pendingAssignment = await db.query.meetingAssignmentsTable.findFirst({
      where: eq(meetingAssignmentsTable.id, assignmentId),
    })

    if (!pendingAssignment) {
      throw new Error(`Assignment ${assignmentId} not found`)
    }

    if (pendingAssignment.status !== "pending") {
      throw new Error(`Assignment ${assignmentId} is not pending`)
    }

    const { meetingId } = pendingAssignment
    const createdAssignments: MeetingAssignment[] = []

    // Create individual assignment records for each target
    for (const target of targets) {
      try {
        const assignmentValues: any = {
          meetingId,
          status: "assigned" as AssignmentStatus,
          assignmentType: "manual",
          assignedAt: new Date(),
          assignedBy,
          reviewedAt: new Date(),
          reviewedBy: assignedBy,
        }

        if (target.type === "user") {
          assignmentValues.userId = target.id
        } else {
          assignmentValues.contactId = target.id
        }

        const assignment = await db
          .insert(meetingAssignmentsTable)
          .values(assignmentValues)
          .returning()

        createdAssignments.push(assignment[0])
        logger.info(`Created assignment for ${target.type} ${target.id} to meeting ${meetingId}`)
      } catch (error) {
        logger.error(`Failed to create assignment for ${target.type} ${target.id}:`, error)
        // Continue with other assignments even if one fails
      }
    }

    // Mark the original pending assignment as dismissed since we've handled it
    await db
      .update(meetingAssignmentsTable)
      .set({
        status: "dismissed" as AssignmentStatus,
        reviewedAt: new Date(),
        reviewedBy: assignedBy,
        notes: `Converted to ${createdAssignments.length} individual assignment(s)`,
        updatedAt: new Date(),
      })
      .where(eq(meetingAssignmentsTable.id, assignmentId))

    logger.info(
      `Dismissed pending assignment ${assignmentId} after creating ${createdAssignments.length} assignments`,
    )

    return createdAssignments
  }

  /**
   * Manually assign a meeting to a user or contact (single assignment - legacy)
   */
  async assignMeetingToUserOrContact(
    assignmentId: string,
    targetId: string,
    targetType: "user" | "contact",
    assignedBy: string,
  ): Promise<MeetingAssignment> {
    const result = await this.assignMeetingToMultipleTargets(
      assignmentId,
      [{ id: targetId, type: targetType }],
      assignedBy,
    )

    if (result.length === 0) {
      throw new Error(`Failed to create assignment for ${targetType} ${targetId}`)
    }

    return result[0]
  }

  /**
   * Manually assign a meeting to a user (legacy method for backward compatibility)
   */
  async assignMeetingToUser(
    assignmentId: string,
    userId: string,
    assignedBy: string,
  ): Promise<MeetingAssignment> {
    return this.assignMeetingToUserOrContact(assignmentId, userId, "user", assignedBy)
  }

  /**
   * Dismiss an assignment
   */
  async dismissAssignment(assignmentId: string, reviewedBy: string, notes?: string): Promise<void> {
    await db
      .update(meetingAssignmentsTable)
      .set({
        status: "dismissed" as AssignmentStatus,
        reviewedAt: new Date(),
        reviewedBy,
        notes,
        updatedAt: new Date(),
      })
      .where(eq(meetingAssignmentsTable.id, assignmentId))

    logger.info(`Dismissed assignment ${assignmentId} by ${reviewedBy}`)
  }

  /**
   * Get all pending assignments for manual review
   */
  async getPendingAssignments(): Promise<MeetingAssignment[]> {
    const assignments = await db.query.meetingAssignmentsTable.findMany({
      where: eq(meetingAssignmentsTable.status, "pending"),
      with: {
        meeting: true,
      },
      orderBy: (assignments, { desc }) => [desc(assignments.createdAt)],
    })

    return assignments
  }

  /**
   * Get unassigned meetings (meetings without any assignments)
   */
  async getUnassignedMeetings(): Promise<Meeting[]> {
    const result = await db.execute(sql`
      SELECT m.id, m.participant_emails, m.meeting_title, m.date
      FROM meetings m
      LEFT JOIN meeting_assignments ma ON m.id = ma.meeting_id
      WHERE ma.id IS NULL
      ORDER BY m.date DESC
      LIMIT 100
    `)

    return result as unknown as Meeting[]
  }

  /**
   * Get assignments for a specific user
   */
  async getUserAssignments(userId: string): Promise<MeetingAssignment[]> {
    const assignments = await db.query.meetingAssignmentsTable.findMany({
      where: and(
        eq(meetingAssignmentsTable.userId, userId),
        eq(meetingAssignmentsTable.status, "assigned"),
      ),
      with: {
        meeting: true,
      },
      orderBy: (assignments, { desc }) => [desc(assignments.assignedAt)],
    })

    return assignments
  }

  /**
   * Get assignments for a specific contact
   */
  async getContactAssignments(contactId: string): Promise<MeetingAssignment[]> {
    const assignments = await db.query.meetingAssignmentsTable.findMany({
      where: and(
        eq(meetingAssignmentsTable.contactId, contactId),
        eq(meetingAssignmentsTable.status, "assigned"),
      ),
      with: {
        meeting: true,
      },
      orderBy: (assignments, { desc }) => [desc(assignments.assignedAt)],
    })

    return assignments
  }

  /**
   * Get all assignments with optional status filter
   */
  async getAllAssignments(statusFilter?: string): Promise<MeetingAssignment[]> {
    const query =
      statusFilter && statusFilter !== "all"
        ? db.query.meetingAssignmentsTable.findMany({
            where: eq(meetingAssignmentsTable.status, statusFilter as AssignmentStatus),
            with: {
              meeting: true,
              user: true,
            },
            orderBy: (assignments, { desc }) => [desc(assignments.createdAt)],
          })
        : db.query.meetingAssignmentsTable.findMany({
            with: {
              meeting: true,
              user: true,
            },
            orderBy: (assignments, { desc }) => [desc(assignments.createdAt)],
          })

    const assignments = await query
    return assignments
  }

  /**
   * Get assignment statistics
   */
  async getAssignmentStats() {
    const stats = await db.execute(sql`
      SELECT 
        status,
        assignment_type,
        COUNT(*) as count
      FROM meeting_assignments
      GROUP BY status, assignment_type
    `)

    const totalMeetings = await db.execute(sql`
      SELECT COUNT(DISTINCT id) as total FROM meetings
    `)

    const assignedMeetings = await db.execute(sql`
      SELECT COUNT(DISTINCT meeting_id) as assigned 
      FROM meeting_assignments 
      WHERE status = 'assigned'
    `)

    return {
      byStatus: stats as unknown as any[],
      totalMeetings: (totalMeetings as unknown as any[])[0]?.total || 0,
      assignedMeetings: (assignedMeetings as unknown as any[])[0]?.assigned || 0,
    }
  }
}
