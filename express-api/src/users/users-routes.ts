import { db, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"
import { verifyTwitterCredentials } from "../utils/twitterLoginAuthentication"
import { parseSecureCredentialsFromRequest, secureTwitterCredentialsMiddleware } from "../utils/passwordHelper"

const router = Router()

/**
 * @swagger
 * /users/get/{id}:
 *   get:
 *     summary: Get a user by ID
 *     description: Retrieves a user's information including their agents, subscriptions, and runtime sessions
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The user's UUID
 *     responses:
 *       200:
 *         description: User found successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Missing required fields
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: User not found
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Failed to get user
 */
router.get("/get/:id", async (req, res) => {
  const { id } = req.params

  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, id),
      with: {
        agents: true,
        agentRuntimeSessions: true,
        ongoingAgentRuntimeSessions: true,
      },
    })
    if (!user) {
      console.log("User not found. Object: ", user)
      return res.status(404).json({ error: "User not found" })
    }
    res.json(user)
  } catch (error) {
    console.error("Error getting user:", error)
    res.status(500).json({ error: "Failed to get user" })
  }
})

/**
 * @swagger
 * /users/verify:
 *   post:
 *     summary: Verify Twitter credentials
 *     description: Verifies Twitter login credentials with base64 encoded password for security
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password_base64
 *               - email
 *             properties:
 *               username:
 *                 type: string
 *                 description: Twitter username
 *                 example: "john_doe"
 *               password_base64:
 *                 type: string
 *                 description: Base64 encoded Twitter password
 *                 example: "UGFzc3dvcmQxMjMh"
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Twitter email
 *                 example: "john@example.com"
 *               encoding:
 *                 type: string
 *                 enum: [base64]
 *                 description: Password encoding type
 *                 example: "base64"
 *     responses:
 *       200:
 *         description: Twitter credentials verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code:
 *                   type: integer
 *                   description: 0 for success, 1 for failure
 *                   example: 0
 *                 valid:
 *                   type: boolean
 *                   description: Whether credentials are valid
 *                   example: true
 *                 message:
 *                   type: string
 *                   description: Verification result message
 *                   example: "Credentials verified successfully"
 *       400:
 *         description: Missing required fields or invalid format
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Missing base64 encoded password. All passwords must be base64 encoded."
 *       500:
 *         description: Verification failed due to technical error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Twitter verification failed"
 */

// Method 1: Using secure middleware (recommended)
router.post("/verify", async (req: any, res) => {
    try {
      // Get raw form data
      const { username, email, password } = req.body;
      
      if (!username || !email || !password) {
        return res.status(400).json({ 
          error: "Missing required fields",
          message: "Username, email, and password are required"
        });
      }
      
      console.log(`📧 Processing Twitter verification for: ${username}`);
      console.log(`🔐 Password: Plain text`);
      
      const verified = await verifyTwitterCredentials(username, password, email);
      
      res.json(verified);
    } catch (error) {
      console.error("Error verifying Twitter credentials:", error);
      res.status(500).json({ 
        error: "Twitter verification failed",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  }
);



export default router
