import { Router } from "express";
import { MeetingAssignmentService } from "./meeting-assignment-service";
import logger from "@squib/logger";

const router = Router();
const assignmentService = new MeetingAssignmentService();

/**
 * Get all pending assignments for manual review
 * GET /api/admin/meeting-assignments/pending
 */
router.get("/pending", async (req, res) => {
  try {
    console.log("Getting pending assignments via assignment-router.ts in /crm/meeting-assignments/pending");
    const pendingAssignments = await assignmentService.getPendingAssignments();
    
    res.status(200).json({
      success: true,
      data: pendingAssignments,
      count: pendingAssignments.length,
    });
  } catch (error) {
    logger.error("Failed to get pending assignments:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Get unassigned meetings
 * GET /api/admin/meeting-assignments/unassigned
 */
router.get("/unassigned", async (req, res) => {
  try {
    console.log("Getting unassigned meetings via assignment-router.ts in /crm/meeting-assignments/unassigned");
    const unassignedMeetings = await assignmentService.getUnassignedMeetings();
    
    res.status(200).json({
      success: true,
      data: unassignedMeetings,
      count: unassignedMeetings.length,
    });
  } catch (error) {
    logger.error("Failed to get unassigned meetings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Manually assign a meeting to multiple users and/or contacts
 * POST /api/admin/meeting-assignments/assign-multiple
 * Body: { assignmentId: string, targets: Array<{id: string, type: 'user'|'contact'}>, assignedBy: string }
 */
router.post("/assign-multiple", async (req, res) => {
  try {
    console.log("Assigning meeting to multiple targets via assignment-router.ts in /crm/meeting-assignments/assign-multiple");
    const { assignmentId, targets, assignedBy } = req.body;
    
    if (!assignmentId || !targets || !Array.isArray(targets) || targets.length === 0 || !assignedBy) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: assignmentId, targets (non-empty array), assignedBy",
      });
    }
    
    // Validate targets format
    for (const target of targets) {
      if (!target.id || !target.type || !['user', 'contact'].includes(target.type)) {
        return res.status(400).json({
          success: false,
          error: "Invalid target format. Each target must have 'id' and 'type' ('user' or 'contact')",
        });
      }
    }
    
    const assignments = await assignmentService.assignMeetingToMultipleTargets(
      assignmentId,
      targets,
      assignedBy
    );
    
    res.status(200).json({
      success: true,
      message: `Meeting assigned to ${assignments.length} participant(s) successfully`,
      data: assignments,
      count: assignments.length,
    });
  } catch (error) {
    logger.error("Failed to assign meeting to multiple targets:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Manually assign a meeting to a user or contact (single assignment)
 * POST /api/admin/meeting-assignments/assign
 * Body: { assignmentId: string, targetId: string, targetType: 'user' | 'contact', assignedBy: string, notes?: string }
 */
router.post("/assign", async (req, res) => {
  try {
    console.log("Assigning meeting via assignment-router.ts in /crm/meeting-assignments/assign");
    const { assignmentId, targetId, targetType, assignedBy, userId, notes } = req.body;
    
    // Handle both new format (targetId, targetType) and legacy format (userId)
    let finalTargetId: string;
    let finalTargetType: 'user' | 'contact';
    
    if (targetId && targetType) {
      finalTargetId = targetId;
      finalTargetType = targetType;
    } else if (userId) {
      // Legacy format - assume it's a user
      finalTargetId = userId;
      finalTargetType = 'user';
    } else {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: either (targetId, targetType) or userId, plus assignedBy",
      });
    }
    
    if (!assignmentId || !assignedBy) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: assignmentId, assignedBy",
      });
    }
    
    const assignment = await assignmentService.assignMeetingToUserOrContact(
      assignmentId,
      finalTargetId,
      finalTargetType,
      assignedBy
    );
    
    res.status(200).json({
      success: true,
      message: "Meeting assigned successfully",
      data: assignment,
    });
  } catch (error) {
    logger.error("Failed to assign meeting:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Dismiss an assignment
 * POST /api/admin/meeting-assignments/dismiss
 * Body: { assignmentId: string, reviewedBy: string, notes?: string }
 */
router.post("/dismiss", async (req, res) => {
  try {
    console.log("Dismissing assignment via assignment-router.ts in /crm/meeting-assignments/dismiss");
    const { assignmentId, reviewedBy, notes } = req.body;
    
    if (!assignmentId || !reviewedBy) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: assignmentId, reviewedBy",
      });
    }
    
    await assignmentService.dismissAssignment(assignmentId, reviewedBy, notes);
    
    res.status(200).json({
      success: true,
      message: "Assignment dismissed successfully",
    });
  } catch (error) {
    logger.error("Failed to dismiss assignment:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Get assignment statistics
 * GET /api/admin/meeting-assignments/stats
 */
router.get("/stats", async (req, res) => {
  try {
    console.log("Getting assignment stats via assignment-router.ts in /crm/meeting-assignments/stats");
    const stats = await assignmentService.getAssignmentStats();
    
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error("Failed to get assignment stats:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Trigger bulk processing of unassigned meetings
 * POST /api/admin/meeting-assignments/bulk-process
 */
router.post("/bulk-process", async (req, res) => {
  try {
    console.log("Bulk processing meetings via assignment-router.ts in /crm/meeting-assignments/bulk-process");
    const unassignedMeetings = await assignmentService.getUnassignedMeetings();
    const results = {
      processed: 0,
      assigned: 0,
      pending: 0,
      errors: 0,
    };
    
    for (const meeting of unassignedMeetings) {
      try {
        const result = await assignmentService.processNewMeeting(meeting.id);
        results.processed++;
        
        if (result.success) {
          results.assigned += result.autoAssigned.length;
          if (result.pendingAssignments.length > 0) {
            results.pending++;
          }
        } else {
          results.errors++;
        }
      } catch (error) {
        logger.error(`Failed to process meeting ${meeting.id}:`, error);
        results.errors++;
      }
    }
    
    res.status(200).json({
      success: true,
      message: "Bulk processing completed",
      data: results,
    });
  } catch (error) {
    logger.error("Failed to bulk process meetings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Get all assignments with optional status filter
 * GET /api/admin/meeting-assignments/all
 */
router.get("/all", async (req, res) => {
  try {
    console.log("Getting all assignments via assignment-router.ts in /crm/meeting-assignments/all");
    const { status } = req.query;
    const assignments = await assignmentService.getAllAssignments(status as string);
    
    res.status(200).json({
      success: true,
      data: assignments,
      count: assignments.length,
    });
  } catch (error) {
    logger.error("Failed to get all assignments:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Get user's assigned meetings
 * GET /api/users/:userId/meetings
 */
router.get("/users/:userId/meetings", async (req, res) => {
  try {
    console.log("Getting user meetings via assignment-router.ts in /crm/meeting-assignments/users/:userId/meetings");
    const { userId } = req.params;
    const assignments = await assignmentService.getUserAssignments(userId);
    
    res.status(200).json({
      success: true,
      data: assignments,
      count: assignments.length,
    });
  } catch (error) {
    logger.error("Failed to get user meetings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * Get contact's assigned meetings
 * GET /api/contacts/:contactId/meetings
 */
router.get("/contacts/:contactId/meetings", async (req, res) => {
  try {
    console.log("Getting contact meetings via assignment-router.ts in /crm/meeting-assignments/contacts/:contactId/meetings");
    const { contactId } = req.params;
    const assignments = await assignmentService.getContactAssignments(contactId);
    
    res.status(200).json({
      success: true,
      data: assignments,
      count: assignments.length,
    });
  } catch (error) {
    logger.error("Failed to get contact meetings:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;