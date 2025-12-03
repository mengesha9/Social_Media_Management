import { db, meetingAssignmentsTable, meetingsTable } from "@squib/db"
import logger from "@squib/logger"
import { v4 as uuidv4 } from "uuid"

/**
 * Simple seed script that creates meetings and assignments without creating users
 * Uses any existing users for assignment testing
 */
async function seedMeetingAssignments() {
  try {
    logger.info("🌱 Starting meeting assignments seed...")

    // Get existing users to use for testing
    const existingUsers = await db.query.usersTable.findMany({
      limit: 5,
    })

    if (existingUsers.length === 0) {
      logger.warn(
        "No existing users found. Please create some users first through the normal app flow.",
      )
      return
    }

    logger.info(`Found ${existingUsers.length} existing users to use for testing`)

    // Create test meetings
    const testMeetings = [
      {
        // Meeting 1: Mix of participants - will auto-assign if emails match existing users
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_1`,
        meetingTitle: "Product Demo Call",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com", // Will match if user exists
          "alec@heysquib.com", // Internal - filtered out
          "external.person@randomcompany.com", // No match - will be pending
        ],
        duration: 45,
        date: new Date().toISOString().split("T")[0],
        transcriptUrl: "https://fireflies.ai/transcript/test1",
      },
      {
        // Meeting 2: Multiple external participants
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_2`,
        meetingTitle: "Partnership Discussion",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          existingUsers[2]?.email || "bob@techstartup.io",
          "team@squiblabs.ai", // Internal - filtered out
        ],
        duration: 60,
        date: new Date(Date.now() - 86400000).toISOString().split("T")[0], // Yesterday
        transcriptUrl: "https://fireflies.ai/transcript/test2",
      },
      {
        // Meeting 3: Only external unmatched participants - should create pending assignment
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_3`,
        meetingTitle: "Sales Discovery Call",
        participantEmails: [
          "prospect1@newclient.com", // No match
          "prospect2@newclient.com", // No match
          "sales@heysquib.com", // Internal - filtered out
        ],
        duration: 30,
        date: new Date(Date.now() - 172800000).toISOString().split("T")[0], // 2 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test3",
      },
      {
        // Meeting 4: Only internal participants - no assignments should be created
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_4`,
        meetingTitle: "Internal Team Sync",
        participantEmails: ["team1@heysquib.com", "team2@squiblabs.ai", "alec@heysquib.com"],
        duration: 30,
        date: new Date().toISOString().split("T")[0],
        transcriptUrl: "https://fireflies.ai/transcript/test4",
      },
      {
        // Meeting 5: Large meeting with mix of participants
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_5`,
        meetingTitle: "Quarterly Business Review",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "ceo@bigcorp.com", // No match - pending
          "cto@bigcorp.com", // No match - pending
          "vp@bigcorp.com", // No match - pending
          "internal@heysquib.com", // Internal - filtered
        ],
        duration: 90,
        date: new Date(Date.now() - 604800000).toISOString().split("T")[0], // 7 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test5",
      },
      // Additional meetings for more volume
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_6`,
        meetingTitle: "Technical Architecture Review",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          "tech.lead@startup.io",
          "dev@innovate.com",
          "architect@heysquib.com",
        ],
        duration: 75,
        date: new Date(Date.now() - 259200000).toISOString().split("T")[0], // 3 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test6",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_7`,
        meetingTitle: "Customer Success Check-in",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "customer@enterprise.com",
          "success@heysquib.com",
        ],
        duration: 45,
        date: new Date(Date.now() - 345600000).toISOString().split("T")[0], // 4 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test7",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_8`,
        meetingTitle: "Marketing Strategy Session",
        participantEmails: [
          "marketing.director@brand.com",
          "creative@agency.io",
          "analyst@data.com",
          "marketing@heysquib.com",
        ],
        duration: 60,
        date: new Date(Date.now() - 432000000).toISOString().split("T")[0], // 5 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test8",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_9`,
        meetingTitle: "Investor Pitch Meeting",
        participantEmails: [
          existingUsers[2]?.email || "bob@techstartup.io",
          "partner@venture.com",
          "associate@fund.io",
          "founder@heysquib.com",
        ],
        duration: 90,
        date: new Date(Date.now() - 518400000).toISOString().split("T")[0], // 6 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test9",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_10`,
        meetingTitle: "Product Roadmap Planning",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "product.manager@saas.com",
          "designer@ux.com",
          "pm@heysquib.com",
        ],
        duration: 120,
        date: new Date(Date.now() - 604800000).toISOString().split("T")[0], // 7 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test10",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_11`,
        meetingTitle: "Sales Training Workshop",
        participantEmails: [
          "sales.rep1@company.com",
          "sales.rep2@company.com",
          "sales.rep3@company.com",
          "trainer@heysquib.com",
        ],
        duration: 180,
        date: new Date(Date.now() - 691200000).toISOString().split("T")[0], // 8 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test11",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_12`,
        meetingTitle: "Legal Contract Review",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "lawyer@legal.com",
          "compliance@regulatory.com",
          "legal@heysquib.com",
        ],
        duration: 60,
        date: new Date(Date.now() - 777600000).toISOString().split("T")[0], // 9 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test12",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_13`,
        meetingTitle: "Data Analytics Deep Dive",
        participantEmails: [
          existingUsers[2]?.email || "bob@techstartup.io",
          "data.scientist@analytics.com",
          "bi.analyst@insights.com",
          "analytics@heysquib.com",
        ],
        duration: 90,
        date: new Date(Date.now() - 864000000).toISOString().split("T")[0], // 10 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test13",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_14`,
        meetingTitle: "HR Policy Discussion",
        participantEmails: ["hr.director@company.com", "benefits@provider.com", "hr@heysquib.com"],
        duration: 45,
        date: new Date(Date.now() - 950400000).toISOString().split("T")[0], // 11 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test14",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_15`,
        meetingTitle: "Security Audit Review",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          "security.auditor@secure.com",
          "compliance@audit.com",
          "security@heysquib.com",
        ],
        duration: 75,
        date: new Date(Date.now() - 1036800000).toISOString().split("T")[0], // 12 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test15",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_16`,
        meetingTitle: "Customer Onboarding Session",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "new.customer@client.com",
          "onboarding@heysquib.com",
        ],
        duration: 60,
        date: new Date(Date.now() - 1123200000).toISOString().split("T")[0], // 13 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test16",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_17`,
        meetingTitle: "API Integration Planning",
        participantEmails: [
          existingUsers[2]?.email || "bob@techstartup.io",
          "integration.lead@partner.com",
          "developer@api.com",
          "tech@heysquib.com",
        ],
        duration: 90,
        date: new Date(Date.now() - 1209600000).toISOString().split("T")[0], // 14 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test17",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_18`,
        meetingTitle: "Budget Planning Meeting",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          "finance.director@company.com",
          "accountant@firm.com",
          "finance@heysquib.com",
        ],
        duration: 120,
        date: new Date(Date.now() - 1296000000).toISOString().split("T")[0], // 15 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test18",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_19`,
        meetingTitle: "Competitive Analysis Review",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "strategy.consultant@firm.com",
          "market.researcher@data.com",
          "strategy@heysquib.com",
        ],
        duration: 75,
        date: new Date(Date.now() - 1382400000).toISOString().split("T")[0], // 16 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test19",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_20`,
        meetingTitle: "Team Retrospective",
        participantEmails: [
          "team.lead@department.com",
          "scrum.master@agile.com",
          "team@heysquib.com",
        ],
        duration: 60,
        date: new Date(Date.now() - 1468800000).toISOString().split("T")[0], // 17 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test20",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_21`,
        meetingTitle: "Vendor Selection Meeting",
        participantEmails: [
          existingUsers[2]?.email || "bob@techstartup.io",
          "vendor1@supplier.com",
          "vendor2@provider.com",
          "procurement@heysquib.com",
        ],
        duration: 90,
        date: new Date(Date.now() - 1555200000).toISOString().split("T")[0], // 18 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test21",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_22`,
        meetingTitle: "Content Strategy Planning",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          "content.director@media.com",
          "copywriter@creative.com",
          "content@heysquib.com",
        ],
        duration: 60,
        date: new Date(Date.now() - 1641600000).toISOString().split("T")[0], // 19 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test22",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_23`,
        meetingTitle: "Infrastructure Planning",
        participantEmails: [
          existingUsers[1]?.email || "jane.smith@acmecorp.com",
          "infrastructure.lead@tech.com",
          "devops@cloud.com",
          "infra@heysquib.com",
        ],
        duration: 90,
        date: new Date(Date.now() - 1728000000).toISOString().split("T")[0], // 20 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test23",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_24`,
        meetingTitle: "Customer Feedback Session",
        participantEmails: [
          existingUsers[2]?.email || "bob@techstartup.io",
          "customer.success@client.com",
          "product.manager@feedback.com",
          "feedback@heysquib.com",
        ],
        duration: 45,
        date: new Date(Date.now() - 1814400000).toISOString().split("T")[0], // 21 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test24",
      },
      {
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_25`,
        meetingTitle: "Regulatory Compliance Review",
        participantEmails: [
          existingUsers[0]?.email || "john.doe@testcompany.com",
          "compliance.officer@regulatory.com",
          "legal.counsel@law.com",
          "compliance@heysquib.com",
        ],
        duration: 120,
        date: new Date(Date.now() - 1900800000).toISOString().split("T")[0], // 22 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test25",
      },
    ]

    // Insert test meetings
    logger.info("Creating test meetings...")
    const createdMeetings = []
    for (const meeting of testMeetings) {
      const result = await db.insert(meetingsTable).values(meeting).returning()
      createdMeetings.push(result[0])
      logger.info(`Created meeting: ${meeting.meetingTitle}`)
    }

    // Create some sample assignments for testing
    logger.info("Creating sample assignments...")

    if (existingUsers.length > 0) {
      // Auto-assigned assignment
      await db.insert(meetingAssignmentsTable).values({
        meetingId: createdMeetings[0].id,
        userId: existingUsers[0].id,
        status: "assigned",
        assignmentType: "auto",
        assignedAt: new Date(),
      })
      logger.info(`Auto-assigned meeting to ${existingUsers[0].email}`)
    }

    if (existingUsers.length > 1) {
      // Manual assignment
      await db.insert(meetingAssignmentsTable).values({
        meetingId: createdMeetings[1].id,
        userId: existingUsers[1].id,
        status: "assigned",
        assignmentType: "manual",
        assignedAt: new Date(Date.now() - 86400000),
        assignedBy: existingUsers[0].id,
        reviewedAt: new Date(Date.now() - 86400000),
        reviewedBy: existingUsers[0].id,
      })
      logger.info(`Manually assigned meeting to ${existingUsers[1].email}`)
    }

    // Create multiple pending assignments for development and testing
    const pendingMeetingIds = [2, 5, 7, 8, 10, 12, 14, 16, 18, 20, 22, 24] // More meetings for pending state

    for (let i = 0; i < pendingMeetingIds.length; i++) {
      const meetingIndex = pendingMeetingIds[i]
      if (createdMeetings[meetingIndex]) {
        await db.insert(meetingAssignmentsTable).values({
          meetingId: createdMeetings[meetingIndex].id,
          status: "pending",
          candidateEmails: [
            `prospect${i + 1}@client${i + 1}.com`,
            `contact${i + 1}@company${i + 1}.com`,
          ],
        })
        logger.info(
          `Created pending assignment for meeting: ${createdMeetings[meetingIndex].meetingTitle}`,
        )
      }
    }

    // Dismissed assignment
    await db.insert(meetingAssignmentsTable).values({
      meetingId: createdMeetings[4].id,
      status: "dismissed",
      candidateEmails: ["ceo@bigcorp.com"],
      reviewedAt: new Date(),
      reviewedBy: existingUsers[0]?.id,
      notes: "CEO was not the decision maker for this meeting",
    })
    logger.info("Created dismissed assignment example")

    logger.info("✅ Seed data created successfully!")
    logger.info(`Created ${testMeetings.length} test meetings`)
    logger.info("Created various assignment types (auto, manual, pending, dismissed)")

    // Show summary
    const assignments = await db.query.meetingAssignmentsTable.findMany()
    const stats = assignments.reduce(
      (acc, assignment) => {
        const key = `${assignment.status}_${assignment.assignmentType || "none"}`
        acc[key] = (acc[key] || 0) + 1
        return acc
      },
      {} as Record<string, number>,
    )

    logger.info("\nAssignment statistics:")
    Object.entries(stats).forEach(([key, count]) => {
      logger.info(`  ${key}: ${count}`)
    })
  } catch (error) {
    logger.error("❌ Seed failed:", error)
    throw error
  }
}

// Run seed if called directly
if (require.main === module) {
  seedMeetingAssignments()
    .then(() => {
      logger.info("Seed completed")
      process.exit(0)
    })
    .catch((error) => {
      logger.error("Seed error:", error)
      process.exit(1)
    })
}

export { seedMeetingAssignments }
