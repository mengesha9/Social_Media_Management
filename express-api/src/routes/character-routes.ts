import { Router } from "express";
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets";
import refineCharacterFile from "../character/refinement/newLoop/refineCharacterFile";
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername";
import { charactersTable, db, eq, postFeedbackTable } from "@squib/db";
import { generateRandomPosts } from "../character/generateRandomPosts";
import { generateRandomReplies } from "../character/generateRandomReplies";

const router = Router();

// Test endpoint for Together API
router.get("/test-together", async (req, res) => {
  try {
    const Together = (await import("together-ai")).default;
    const apiKey = process.env.TOGETHER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "TOGETHER_API_KEY not set",
        env: Object.keys(process.env).filter((key) => key.includes("TOGETHER")),
      });
    }

    console.log(
      `[Test] Testing Together API with key: ${apiKey.substring(0, 10)}...`
    );
    const together = new Together({ apiKey });

    // Simple test with minimal data
    const testStart = Date.now();
    const response = await together.embeddings.create({
      model: "togethercomputer/m2-bert-80M-8k-retrieval",
      input: ["test"],
    });
    const testEnd = Date.now();

    return res.status(200).json({
      success: true,
      apiKeyPresent: true,
      apiKeyPrefix: apiKey.substring(0, 10),
      embeddingLength: response.data[0].embedding.length,
      responseTime: testEnd - testStart,
      message: "Together API is working correctly",
    });
  } catch (error) {
    console.error("[Test] Together API test failed:", error);
    return res.status(500).json({
      error: "Together API test failed",
      details: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
});

// generates posts based on a character file
// we choose 5 topics at random, and then generate 10 posts for each topic
// router.post("/generate-posts", async (req, res) => {
//   try {
//     const { userId } = req.body;
//     if (!userId) {
//       console.log("Missing userId in request body");
//       return res.status(400).json({ error: "Missing userId" });
//     }

//     const characterFile = await db.query.charactersTable.findFirst({
//       where: eq(charactersTable.userId, userId),
//     });

//     if (!characterFile) {
//       console.log("Character file not found for userId:", userId);
//       return res.status(400).json({ error: "Character file not found" });
//     }

//     const posts = await generateRandomPosts(characterFile);

//     return res.status(200).json({ posts });
//   } catch (error) {
//     console.error("Error in generate-posts:", error);
//     return res.status(500).json({
//       error: "Failed to generate posts",
//       details: error instanceof Error ? error.message : "Unknown error",
//     });
//   }
// });

// router.post("/generate-replies", async (req, res) => {
//   const { userId } = req.body;
//   if (!userId) {
//     console.log("Missing userId in request body");
//     return res.status(400).json({ error: "Missing userId" });
//   }
//   const characterFile = await db.query.charactersTable.findFirst({
//     where: eq(charactersTable.userId, userId),
//   });

//   if (!characterFile) {
//     console.log("Character file not found for userId:", userId);
//     return res.status(400).json({ error: "Character file not found" });
//   }

//   const replies = await generateRandomReplies(characterFile);
//   return res.status(200).json({ replies });
// });

// creates a character file
router.post("/create", async (req, res) => {
  const { username, name, websites, userId } = req.body;

  if (!username || !name) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  if (!userId) {
    return res.status(400).json({ error: "Missing userId" });
  }

  // Start the character creation process in the background
  setImmediate(async () => {
    try {
      console.log(
        `[Character Creation] Starting background process for user ${userId}, username: ${username}`
      );

      const { tweets, error, cursors, twitterName, bio } =
        await getUsersTimelineByUsername(username);
      if (!tweets || error) {
        console.error(
          `[Character Creation] Error getting tweets for ${username}: ${error}`
        );
        return;
      }

      const contentStrings = tweets
        .filter((tweet) => !tweet.retweetedTweet)
        .filter((tweet) => !tweet.quoted)
        .filter((tweet) => !tweet.replyTo)
        .map((tweet) => {
          return {
            ...tweet,
            fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
          };
        })
        .map((tweet) => tweet.fullText.trim())
        .filter((tweet) => tweet.trim() !== "")
        .filter((tweet) => !tweet.includes("RT: "))
        .filter((tweet) => tweet.length > 6);

      const topContentStrings = tweets
        .filter((tweet) => !tweet.retweetedTweet)
        .filter((tweet) => !tweet.quoted)
        .filter((tweet) => !tweet.replyTo)
        .map((tweet) => {
          return {
            ...tweet,
            fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
          };
        })
        .sort((a, b) => b.likeCount - a.likeCount)
        .slice(0, 250)
        .map((tweet) => tweet.fullText);

      const random20TopStrings = topContentStrings
        .sort(() => Math.random() - 0.5)
        .slice(0, 20);

      console.log(
        `[Character Creation] Got ${contentStrings.length} tweets for user: ${username}`
      );

      const {
        initialCharacterFileData,
        error: createInitialCharacterFileError,
      } = await createInitialCharacterFileFromTweets(
        contentStrings,
        random20TopStrings,
        bio,
        username
      );

      if (!initialCharacterFileData || createInitialCharacterFileError) {
        console.error(
          `[Character Creation] Error creating initial character file for ${username}: ${createInitialCharacterFileError}`
        );
        return;
      }

      const refined = await refineCharacterFile(
        initialCharacterFileData,
        contentStrings,
        {
          name: twitterName,
          twitterUsername: username,
        },
        {
          useNaturalGeneration: true,
          loopCount: 3,
        }
      );

      // Map messageExamples to the correct format
      const messageExamples = refined.characterFile.messageExamples.map(
        (conversation) =>
          conversation.map((msg) => ({
            user: msg.name,
            content: msg.content,
          }))
      );

      // Save character to database
      const [character] = await db
        .insert(charactersTable)
        .values({
          userId,
          name,
          username,
          websites: Array.isArray(websites)
            ? websites.join(",")
            : websites || "",
          system: refined.characterFile.system || "",
          bio: refined.characterFile.bio,
          lore: refined.characterFile.lore,
          adjectives: refined.characterFile.adjectives,
          knowledge: refined.characterFile.knowledge,
          postExamples: refined.characterFile.postExamples,
          topics: refined.characterFile.topics,
          messageExamples: messageExamples,
          style: refined.characterFile.style,
          finishedAt: new Date(),
        })
        .returning();

      console.log(
        `[Character Creation] Successfully created character ${character.id} for user ${userId}`
      );

      try {
        console.log(
          `[Character Creation] Generating initial posts and replies for user ${userId}`
        );

        // Generate posts
        const generatedPosts = await generateRandomPosts(character);

        // Generate replies
        const generatedReplies = await generateRandomReplies(character);

        // Prepare posts for database insertion
        const postsToInsert = Object.values(generatedPosts)
          .flat()
          .filter((post) => post.post && post.thought)
          .map((post) => ({
            id: post.id,
            userId: userId,
            type: "post" as const,
            post: post.post!,
            thought: post.thought!,
            adjective: post.adjective,
            topic: post.topic,
            style: post.style,
            wasApproved: null,
            feedback: null,
            replyingTo: null,
          }));

        // Prepare replies for database insertion
        const repliesToInsert = Object.values(generatedReplies)
          .flat()
          .filter((reply) => reply.post && reply.thought)
          .map((reply) => ({
            id: reply.id,
            userId: userId,
            type: "reply" as const,
            post: reply.post!,
            thought: reply.thought!,
            adjective: reply.adjective,
            topic: reply.topic,
            style: reply.style,
            wasApproved: null,
            feedback: null,
            replyingTo: reply.replyingTo,
          }));

        // Insert all posts and replies into the database
        if (postsToInsert.length > 0 || repliesToInsert.length > 0) {
          await db
            .insert(postFeedbackTable)
            .values([...postsToInsert, ...repliesToInsert]);

          console.log(
            `[Character Creation] Successfully generated and stored ${postsToInsert.length} posts and ${repliesToInsert.length} replies for user ${userId}`
          );
        }
      } catch (error) {
        console.error(
          `[Character Creation] Failed to generate initial posts/replies for user ${userId}:`,
          error
        );
        // Don't throw - this is not critical for character creation
      }
    } catch (error) {
      console.error(
        `[Character Creation] Background process failed for user ${userId}:`,
        error
      );
      // Don't throw - this is a background process
    }
  });

  // Return immediately with success
  console.log(
    `[Character Creation] Queued character creation for user ${userId}`
  );
  return res.status(200).json({
    success: true,
    message: "Character creation started",
  });
});

export default router;
