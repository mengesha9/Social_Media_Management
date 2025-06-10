import { Router } from "express";
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets";
import refineCharacterFile from "../character/refinement/newLoop/refineCharacterFile";
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername";
import { charactersTable, db, eq } from "@squib/db";
import { generateRandomPosts } from "../character/generateRandomPosts";
import { generateRandomReplies } from "../character/generateRandomReplies";

const router = Router();

// generates posts based on a character file
router.post("/generate-posts", async (req, res) => {
  try {
    console.log("Generate posts request received");
    console.log("Request body:", req.body);

    const { userId } = req.body;
    if (!userId) {
      console.log("Missing userId in request body");
      return res.status(400).json({ error: "Missing userId" });
    }

    console.log("Looking for character file for userId:", userId);
    const characterFile = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.userId, userId),
    });

    if (!characterFile) {
      console.log("Character file not found for userId:", userId);
      return res.status(400).json({ error: "Character file not found" });
    }

    console.log("Generating posts for character:", characterFile.name);
    const posts = await generateRandomPosts(characterFile);
    console.log("Generated posts:", posts.length);

    return res.status(200).json({ posts });
  } catch (error) {
    console.error("Error in generate-posts:", error);
    return res.status(500).json({
      error: "Failed to generate posts",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

router.post("/generate-replies", async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ error: "Missing userId" });
  }
  const characterFile = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, userId),
  });

  if (!characterFile) {
    return res.status(400).json({ error: "Character file not found" });
  }

  const replies = await generateRandomReplies(characterFile);
  return res.status(200).json({ replies });
});

// creates a character file
router.post("/create", async (req, res) => {
  const { username, name, websites, userId } = req.body;

  if (!username || !name) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const { tweets, error, cursors, twitterName, bio } =
    await getUsersTimelineByUsername(username);
  if (!tweets || error) {
    return res.status(500).json({ error: `Error getting tweets: ${error}` });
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

  console.log("We got ", contentStrings.length, " tweets for user: ", username);

  const { initialCharacterFileData, error: createInitialCharacterFileError } =
    await createInitialCharacterFileFromTweets(
      contentStrings,
      random20TopStrings,
      bio,
      username
    );

  if (!initialCharacterFileData || createInitialCharacterFileError) {
    return res.status(500).json({
      error: `Error creating initial character file: ${createInitialCharacterFileError}`,
    });
  }

  const refined = await refineCharacterFile(
    initialCharacterFileData,
    contentStrings,
    {
      name: twitterName,
      twitterUsername: username,
    }
  );

  try {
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
        websites: Array.isArray(websites) ? websites.join(",") : websites || "",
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

    return res.status(200).json({
      success: true,
      characterId: character.id,
      character: character,
    });
  } catch (dbError) {
    console.error("Database error:", dbError);
    return res.status(500).json({
      error: "Failed to save character to database",
      details: dbError instanceof Error ? dbError.message : "Unknown error",
    });
  }
});

export default router;
