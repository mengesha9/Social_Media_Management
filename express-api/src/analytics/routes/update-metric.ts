import { actionsTable, agentMetricsTable, db } from "@squib/db";
import { and, eq, InferSelectModel, sql } from "drizzle-orm";
import { Router } from "express";

const router = Router();

interface PostBody {
  operationType: InferSelectModel<typeof actionsTable>["type"];
}

/**
 * @swagger
 * /analytics/update-metric/{agentId}:
 *   post:
 *     summary: Update agent metrics and top tweets
 *     description: Updates the metrics and top tweets for a specific agent
 *     tags: [Analytics]
 *     parameters:
 *       - in: path
 *         name: agentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The ID of the agent
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           object:
 *             properties:
 *               operationType:
 *                 type: string
 *                 enum:
 *                   - post
 *                   - reply
 *                   - repost
 *                   - like
 *                 example: "post"
 *     responses:
 *       200:
 *         description: Successfully updated metrics and top tweets
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Successfully updated table
 *       400:
 *         description: Missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */

type ColumnMap = {
  [key in InferSelectModel<typeof actionsTable>["type"]]: keyof Omit<
    InferSelectModel<typeof agentMetricsTable>,
    "agentId" | "client" | "time"
  >;
};

const columnMap: ColumnMap = {
  post: "postsSentCount",
  reply: "repliesSentCount",
  repost: "repostsSentCount",
  like: "likesSentCount",
};

router.post("/:agentId", async (req, res) => {
  const agentId = req.params.agentId;
  const { operationType } = req.body as PostBody;
  if (!agentId || !operationType) {
    return res.status(400).json({ error: "Missing agentId or operationType" });
  }
  if (
    operationType !== "post" &&
    operationType !== "reply" &&
    operationType !== "repost" &&
    operationType !== "like"
  ) {
    return res.status(400).json({ error: "Invalid operationType" });
  }
  const currentHour = new Date();
  currentHour.setMinutes(0, 0, 0);

  try {
    const columnName = columnMap[operationType];
    console.log(
      `Updating column: ${columnName} for operation type: ${operationType}`
    );

    await db
      .insert(agentMetricsTable)
      .values({
        time: currentHour,
        agentId: agentId,
        client: "twitter",
        [columnName]: 1,
      })
      .onConflictDoUpdate({
        target: [
          agentMetricsTable.time,
          agentMetricsTable.agentId,
          agentMetricsTable.client,
        ],
        set: {
          ...(columnName === "postsSentCount" && {
            postsSentCount: sql`${agentMetricsTable.postsSentCount} + 1`,
          }),
          ...(columnName === "repliesSentCount" && {
            repliesSentCount: sql`${agentMetricsTable.repliesSentCount} + 1`,
          }),
          ...(columnName === "repostsSentCount" && {
            repostsSentCount: sql`${agentMetricsTable.repostsSentCount} + 1`,
          }),
          ...(columnName === "likesSentCount" && {
            likesSentCount: sql`${agentMetricsTable.likesSentCount} + 1`,
          }),
        },
        setWhere: and(
          eq(agentMetricsTable.time, currentHour),
          eq(agentMetricsTable.agentId, agentId),
          eq(agentMetricsTable.client, "twitter")
        ),
      });
    res.json({ message: "Successfully updated table" });
  } catch (error) {
    console.error("Error updating agent metrics:", error);
    res.status(500).json({ error: "Failed to update table" });
  }
});

export default router;
