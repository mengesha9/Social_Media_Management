import { db, sql } from "@squib/db";
import logger from "@squib/logger";

/**
 * Migration script to process historical meetings and create assignments
 * This uses efficient SQL queries to batch process all unassigned meetings
 */
export async function migrateMeetingAssignments() {
  try {
    logger.info("Starting meeting assignments migration...");

    // Single bulk upsert query for all unassigned meetings
    const result = await db.execute(sql`
      WITH unassigned_meetings AS (
        SELECT m.id, m.participant_emails
        FROM meetings m
        LEFT JOIN meeting_assignments ma ON m.id = ma.meeting_id
        WHERE ma.id IS NULL
          AND m.participant_emails IS NOT NULL
          AND array_length(m.participant_emails, 1) > 0
      ),
      filtered_participants AS (
        SELECT 
          um.id as meeting_id,
          array_agg(DISTINCT email) FILTER (
            WHERE email NOT LIKE '%@heysquib.com' 
            AND email NOT LIKE '%@squiblabs.ai'
            AND email IS NOT NULL
            AND email != ''
          ) as external_emails
        FROM unassigned_meetings um,
        unnest(um.participant_emails) as email
        GROUP BY um.id
      ),
      user_matches AS (
        SELECT 
          fp.meeting_id,
          u.id as user_id,
          u.email,
          fp.external_emails
        FROM filtered_participants fp
        LEFT JOIN LATERAL (
          SELECT u.id, u.email
          FROM users u
          WHERE lower(u.email) = ANY(
            SELECT lower(email) FROM unnest(fp.external_emails) as email
          )
        ) u ON true
        WHERE fp.external_emails IS NOT NULL 
          AND array_length(fp.external_emails, 1) > 0
      ),
      assignments_to_create AS (
        -- Create assignments for matched users
        SELECT DISTINCT
          meeting_id,
          user_id,
          'assigned'::assignment_status as status,
          'auto'::assignment_type as assignment_type,
          NULL::text[] as candidate_emails,
          NOW() as assigned_at
        FROM user_matches
        WHERE user_id IS NOT NULL
        
        UNION ALL
        
        -- Create pending assignments for meetings with only unmatched emails
        SELECT DISTINCT
          meeting_id,
          NULL as user_id,
          'pending'::assignment_status as status,
          NULL::assignment_type as assignment_type,
          external_emails as candidate_emails,
          NULL as assigned_at
        FROM user_matches
        WHERE meeting_id NOT IN (
          SELECT meeting_id FROM user_matches WHERE user_id IS NOT NULL
        )
      )
      INSERT INTO meeting_assignments (
        meeting_id, 
        user_id, 
        status, 
        assignment_type, 
        candidate_emails, 
        assigned_at,
        created_at,
        updated_at
      )
      SELECT 
        meeting_id,
        user_id,
        status,
        assignment_type,
        candidate_emails,
        assigned_at,
        NOW(),
        NOW()
      FROM assignments_to_create
      ON CONFLICT (meeting_id, user_id) 
      WHERE user_id IS NOT NULL
      DO NOTHING
      RETURNING *
    `);

    const rowCount = result.rows.length;
    logger.info(`✅ Migration completed. Created ${rowCount} meeting assignments`);

    // Get statistics
    const stats = await db.execute(sql`
      SELECT 
        status,
        assignment_type,
        COUNT(*) as count
      FROM meeting_assignments
      GROUP BY status, assignment_type
      ORDER BY status, assignment_type
    `);

    logger.info("Assignment statistics after migration:");
    stats.rows.forEach((row: any) => {
      logger.info(`  ${row.status} (${row.assignment_type || 'N/A'}): ${row.count}`);
    });

    return {
      success: true,
      assignmentsCreated: rowCount,
      statistics: stats.rows,
    };
  } catch (error) {
    logger.error("❌ Migration failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Run migration if called directly
if (require.main === module) {
  migrateMeetingAssignments()
    .then((result) => {
      if (result.success) {
        logger.info("Migration completed successfully");
        process.exit(0);
      } else {
        logger.error("Migration failed:", result.error);
        process.exit(1);
      }
    })
    .catch((error) => {
      logger.error("Unexpected error:", error);
      process.exit(1);
    });
}