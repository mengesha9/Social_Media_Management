import {
  db,
  meetingAssignmentsTable,
  meetingsTable,
  usersTable,
  MeetingAssignment,
  NewMeetingAssignment,
  assignmentStatusEnum,
} from "@squib/db"

type AssignmentStatus = (typeof assignmentStatusEnum.enumValues)[number]
import { eq, and, inArray, sql } from "drizzle-orm"
import logger from "@squib/logger"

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
   * This is the main entry point when a meeting is received from Fireflies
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

    // Find matching users for all participants
    const matchingUsers = await this.findUsersByEmails(allParticipantEmails)

    // Create assignments for matched users
    const assignments: AssignmentResult[] = []
    const assignedEmails = new Set<string>()

    for (const user of matchingUsers) {
      try {
        const assignment = await db
          .insert(meetingAssignmentsTable)
          .values({
            meetingId,
            userId: user.id,
            status: "assigned" as AssignmentStatus,
            assignmentType: "auto",
            assignedAt: new Date(),
          })
          .returning()

        assignments.push({
          assignmentId: assignment[0].id,
          userId: user.id,
          email: user.email,
        })

        assignedEmails.add(user.email.toLowerCase())
        logger.info(`Auto-assigned meeting ${meetingId} to user ${user.email}`)
      } catch (error) {
        logger.error(`Error assigning meeting to user ${user.email}:`, error)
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
   * Manually assign a meeting to a user
   */
  async assignMeetingToUser(
    assignmentId: string,
    userId: string,
    assignedBy: string,
  ): Promise<MeetingAssignment> {
    const assignment = await db
      .update(meetingAssignmentsTable)
      .set({
        userId,
        status: "assigned" as AssignmentStatus,
        assignmentType: "manual",
        assignedAt: new Date(),
        assignedBy,
        reviewedAt: new Date(),
        reviewedBy: assignedBy,
        updatedAt: new Date(),
      })
      .where(eq(meetingAssignmentsTable.id, assignmentId))
      .returning()

    if (assignment.length === 0) {
      throw new Error(`Assignment ${assignmentId} not found`)
    }

    logger.info(`Manually assigned assignment ${assignmentId} to user ${userId} by ${assignedBy}`)

    return assignment[0]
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
