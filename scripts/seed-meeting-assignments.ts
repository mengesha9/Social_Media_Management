import { db, meetingsTable, usersTable, meetingAssignmentsTable, sql } from "@squib/db";
import { v4 as uuidv4 } from "uuid";
import logger from "@squib/logger";

/**
 * Seed script to create test meetings and users for testing the meeting assignment flow
 */
async function seedMeetingAssignments() {
  try {
    logger.info("🌱 Starting meeting assignments seed...");

    // First, let's check if we have any existing users we can use
    const existingUsers = await db.query.usersTable.findMany({
      limit: 3,
    });

    let testUsers;
    if (existingUsers.length >= 3) {
      // Use existing users
      testUsers = existingUsers.slice(0, 3);
      logger.info(`Using ${testUsers.length} existing users for testing`);
    } else {
      // Insert into auth.users first (required by foreign key constraint)
      const authUserIds = [uuidv4(), uuidv4(), uuidv4()];
      
      // Note: In a real scenario, you'd use Supabase auth to create users
      // For seeding, we'll insert directly into auth.users first
      await db.execute(sql`
        INSERT INTO auth.users (id, email, encrypted_password, created_at, updated_at, email_confirmed_at, confirmation_token)
        VALUES 
          (${authUserIds[0]}, 'john.doe@testcompany.com', 'fake_password', NOW(), NOW(), NOW(), ''),
          (${authUserIds[1]}, 'jane.smith@acmecorp.com', 'fake_password', NOW(), NOW(), NOW(), ''),
          (${authUserIds[2]}, 'bob@techstartup.io', 'fake_password', NOW(), NOW(), NOW(), '')
        ON CONFLICT (email) DO NOTHING
      `);

      testUsers = [
        {
          id: authUserIds[0],
          fullName: "John Doe",
          email: "john.doe@testcompany.com",
          stripeCustomerId: `cus_test_${Date.now()}_1`,
        },
        {
          id: authUserIds[1],
          fullName: "Jane Smith", 
          email: "jane.smith@acmecorp.com",
          stripeCustomerId: `cus_test_${Date.now()}_2`,
        },
        {
          id: authUserIds[2],
          fullName: "Bob Johnson",
          email: "bob@techstartup.io",
          stripeCustomerId: `cus_test_${Date.now()}_3`,
        },
      ];

      // Insert test users into public.users
      logger.info("Creating test users...");
      for (const user of testUsers) {
        await db.insert(usersTable).values(user).onConflictDoNothing();
      }
    }

    // Create test meetings
    const testMeetings = [
      {
        // Meeting 1: Mix of internal and external participants - should auto-assign to John
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_1`,
        meetingTitle: "Product Demo Call",
        participantEmails: [
          "john.doe@testcompany.com", // Will match John Doe
          "alec@heysquib.com", // Internal - filtered out
          "external.person@randomcompany.com", // No match - will be pending
        ],
        duration: 45,
        date: new Date().toISOString().split('T')[0],
        transcriptUrl: "https://fireflies.ai/transcript/test1",
      },
      {
        // Meeting 2: Multiple external participants - should auto-assign to Jane and Bob
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_2`,
        meetingTitle: "Partnership Discussion",
        participantEmails: [
          "jane.smith@acmecorp.com", // Will match Jane Smith
          "bob@techstartup.io", // Will match Bob Johnson
          "team@squiblabs.ai", // Internal - filtered out
        ],
        duration: 60,
        date: new Date(Date.now() - 86400000).toISOString().split('T')[0], // Yesterday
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
        date: new Date(Date.now() - 172800000).toISOString().split('T')[0], // 2 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test3",
      },
      {
        // Meeting 4: Only internal participants - no assignments should be created
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_4`,
        meetingTitle: "Internal Team Sync",
        participantEmails: [
          "team1@heysquib.com",
          "team2@squiblabs.ai",
          "alec@heysquib.com",
        ],
        duration: 30,
        date: new Date().toISOString().split('T')[0],
        transcriptUrl: "https://fireflies.ai/transcript/test4",
      },
      {
        // Meeting 5: Large meeting with mix of participants
        id: uuidv4(),
        meetingId: `test_meeting_${Date.now()}_5`,
        meetingTitle: "Quarterly Business Review",
        participantEmails: [
          "john.doe@testcompany.com", // Will match John
          "jane.smith@acmecorp.com", // Will match Jane
          "ceo@bigcorp.com", // No match - pending
          "cto@bigcorp.com", // No match - pending
          "vp@bigcorp.com", // No match - pending
          "internal@heysquib.com", // Internal - filtered
        ],
        duration: 90,
        date: new Date(Date.now() - 604800000).toISOString().split('T')[0], // 7 days ago
        transcriptUrl: "https://fireflies.ai/transcript/test5",
      },
    ];

    // Insert test meetings
    logger.info("Creating test meetings...");
    for (const meeting of testMeetings) {
      await db.insert(meetingsTable).values(meeting).onConflictDoNothing();
    }

    // Create some manual assignments for testing
    logger.info("Creating sample assignments...");
    
    // Auto-assigned to John from Meeting 1
    await db.insert(meetingAssignmentsTable).values({
      meetingId: testMeetings[0].id,
      userId: testUsers[0].id, // John
      status: "assigned",
      assignmentType: "auto",
      assignedAt: new Date(),
    }).onConflictDoNothing();

    // Pending assignment for unmatched email from Meeting 1
    await db.insert(meetingAssignmentsTable).values({
      meetingId: testMeetings[0].id,
      status: "pending",
      candidateEmails: ["external.person@randomcompany.com"],
    }).onConflictDoNothing();

    // Auto-assigned to Jane and Bob from Meeting 2
    await db.insert(meetingAssignmentsTable).values([
      {
        meetingId: testMeetings[1].id,
        userId: testUsers[1].id, // Jane
        status: "assigned",
        assignmentType: "auto",
        assignedAt: new Date(Date.now() - 86400000),
      },
      {
        meetingId: testMeetings[1].id,
        userId: testUsers[2].id, // Bob
        status: "assigned",
        assignmentType: "auto",
        assignedAt: new Date(Date.now() - 86400000),
      },
    ]).onConflictDoNothing();

    // Pending assignment for Meeting 3
    await db.insert(meetingAssignmentsTable).values({
      meetingId: testMeetings[2].id,
      status: "pending",
      candidateEmails: ["prospect1@newclient.com", "prospect2@newclient.com"],
    }).onConflictDoNothing();

    // One dismissed assignment for testing
    await db.insert(meetingAssignmentsTable).values({
      meetingId: testMeetings[4].id,
      status: "dismissed",
      candidateEmails: ["ceo@bigcorp.com"],
      reviewedAt: new Date(),
      reviewedBy: testUsers[0].id, // John dismissed it
      notes: "This was a test dismissal",
    }).onConflictDoNothing();

    logger.info("✅ Seed data created successfully!");
    logger.info(`Created ${testUsers.length} test users`);
    logger.info(`Created ${testMeetings.length} test meetings`);
    logger.info("Created various assignment types (auto, pending, dismissed)");

    // Show summary
    const stats = await db.execute(`
      SELECT 
        status,
        assignment_type,
        COUNT(*) as count
      FROM meeting_assignments
      GROUP BY status, assignment_type
      ORDER BY status, assignment_type
    `);

    logger.info("\nAssignment statistics:");
    stats.rows.forEach((row: any) => {
      logger.info(`  ${row.status} (${row.assignment_type || 'N/A'}): ${row.count}`);
    });

  } catch (error) {
    logger.error("❌ Seed failed:", error);
    throw error;
  }
}

// Run seed if called directly
if (require.main === module) {
  seedMeetingAssignments()
    .then(() => {
      logger.info("Seed completed");
      process.exit(0);
    })
    .catch((error) => {
      logger.error("Seed error:", error);
      process.exit(1);
    });
}

export { seedMeetingAssignments };