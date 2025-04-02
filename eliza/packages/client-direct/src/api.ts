import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import path from "path";
import fs from "fs";
import crypto from "crypto";

import {
    type AgentRuntime,
    elizaLogger,
    getEnvVariable,
    type UUID,
    validateCharacterConfig,
    validateUuid,
    type Character,
    type BehaviorSettings,
} from "@elizaos/core";

import type { DirectClient } from ".";

interface UUIDParams {
    agentId: UUID;
    roomId?: UUID;
}

function validateUUIDParams(
    params: { agentId: string; roomId?: string },
    res: express.Response
): UUIDParams | null {
    const agentId = validateUuid(params.agentId);
    if (!agentId) {
        res.status(400).json({
            error: "Invalid AgentId format. Expected to be a UUID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
        });
        return null;
    }

    if (params.roomId) {
        const roomId = validateUuid(params.roomId);
        if (!roomId) {
            res.status(400).json({
                error: "Invalid RoomId format. Expected to be a UUID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
            });
            return null;
        }
        return { agentId, roomId };
    }

    return { agentId };
}

export function createApiRouter(
    agents: Map<string, AgentRuntime>,
    directClient: DirectClient
) {
    const router = express.Router();

    router.use(cors());
    router.use(bodyParser.json());
    router.use(bodyParser.urlencoded({ extended: true }));
    router.use(
        express.json({
            limit: getEnvVariable("EXPRESS_MAX_PAYLOAD") || "100kb",
        })
    );

    router.get("/", (req, res) => {
        res.send("Welcome, this is the REST API!");
    });

    router.get("/agents", (req, res) => {
        const agentsList = Array.from(agents.values()).map((agent) => ({
            id: agent.agentId,
            name: agent.character.name,
            clients: Object.keys(agent.clients),
        }));
        res.json({ agents: agentsList });
    });

    router.get("/storage", async (req, res) => {
        try {
            const uploadDir = path.join(process.cwd(), "data", "characters");
            const files = await fs.promises.readdir(uploadDir);
            res.json({ files });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    router.get("/agents/:agentId", (req, res) => {
        const { agentId } = validateUUIDParams(req.params, res) ?? {
            agentId: null,
        };
        if (!agentId) return;

        const agent = agents.get(agentId);

        if (!agent) {
            res.status(404).json({ error: "Agent not found" });
            return;
        }

        const character = agent?.character;
        if (character?.settings?.secrets) {
            delete character.settings.secrets;
        }

        res.json({
            id: agent.agentId,
            character: agent.character,
        });
    });

    router.delete("/agents/:agentId", async (req, res) => {
        const { agentId } = validateUUIDParams(req.params, res) ?? {
            agentId: null,
        };
        if (!agentId) return;

        const agent: AgentRuntime = agents.get(agentId);

        if (agent) {
            await agent.stop();
            directClient.unregisterAgent(agent);
            res.status(204).json({ success: true });
        } else {
            res.status(404).json({ error: "Agent not found" });
        }
    });

    router.get("/agent-status", (req, res) => {
        elizaLogger.info("Getting agent status");
        const agentIds = req.query.agentIds;

        if (!agentIds) {
            elizaLogger.info(
                "No agentIds provided, returning all agents statuses: ",
                agents
            );
            const statuses = Array.from(agents.keys()).reduce((acc, id) => {
                acc[id] = true;
                return acc;
            }, {});
            res.json(statuses);
            return;
        }
        // Split the string if it contains commas
        const idsArray = Array.isArray(agentIds)
            ? agentIds
            : agentIds.toString().split(",");

        const statuses = idsArray.reduce((acc, id: string) => {
            acc[id] = agents.has(id);
            return acc;
        }, {});

        res.json(statuses);
    });

    router.post("/agents/:agentId", async (req, res) => {
        const { agentId } = validateUUIDParams(req.params, res) ?? {
            agentId: null,
        };
        if (!agentId) return;

        let agent: AgentRuntime = agents.get(agentId);

        // stores the json data before it is modified with added data
        const characterJson = { ...req.body };

        // Decrypt Twitter password if it exists

        // load character from body
        const character = {
            id: agentId,
            ...req.body,
            // Ensure these fields exist with defaults if not provided
            plugins: req.body.plugins || [],
            clients: req.body.clients || [],
            style: req.body.style || { all: [], chat: [], post: [] },
        };
        try {
            validateCharacterConfig(character);
        } catch (e) {
            elizaLogger.error(`Error parsing character: ${e}`);
            res.status(400).json({
                success: false,
                message: e.message,
            });
            return;
        }

        // start it up (and register it)
        try {
            agent = await directClient.startAgent(character);
            elizaLogger.log(`${agentId} started`);
        } catch (e) {
            elizaLogger.error(`Error starting agent: ${e}`);
            res.status(500).json({
                success: false,
                message: e.message,
            });
            return;
        }

        res.json({
            id: character.id,
            character: character,
        });
    });

    router.get("/agents/:agentId/:roomId/memories", async (req, res) => {
        const { agentId, roomId } = validateUUIDParams(req.params, res) ?? {
            agentId: null,
            roomId: null,
        };
        if (!agentId || !roomId) return;

        let runtime = agents.get(agentId);

        // if runtime is null, look for runtime with the same name
        if (!runtime) {
            runtime = Array.from(agents.values()).find(
                (a) => a.character.name.toLowerCase() === agentId.toLowerCase()
            );
        }

        if (!runtime) {
            res.status(404).send("Agent not found");
            return;
        }

        try {
            const memories = await runtime.messageManager.getMemories({
                roomId,
            });
            const response = {
                agentId,
                roomId,
                memories: memories.map((memory) => ({
                    id: memory.id,
                    userId: memory.userId,
                    agentId: memory.agentId,
                    createdAt: memory.createdAt,
                    content: {
                        text: memory.content.text,
                        action: memory.content.action,
                        source: memory.content.source,
                        url: memory.content.url,
                        inReplyTo: memory.content.inReplyTo,
                        attachments: memory.content.attachments?.map(
                            (attachment) => ({
                                id: attachment.id,
                                url: attachment.url,
                                title: attachment.title,
                                source: attachment.source,
                                description: attachment.description,
                                text: attachment.text,
                                contentType: attachment.contentType,
                            })
                        ),
                    },
                    embedding: memory.embedding,
                    roomId: memory.roomId,
                    unique: memory.unique,
                    similarity: memory.similarity,
                })),
            };

            res.json(response);
        } catch (error) {
            console.error("Error fetching memories:", error);
            res.status(500).json({ error: "Failed to fetch memories" });
        }
    });

    router.post("/agent/start", async (req, res) => {
        const { characterPath, characterJson } = req.body;
        elizaLogger.info("Got: ", req.body);
        try {
            let character: Character;
            if (characterJson) {
                character = await directClient.jsonToCharacter(
                    characterPath,
                    characterJson
                );
            } else if (characterPath) {
                character = await directClient.loadCharacterTryPath(
                    characterPath
                );
            } else {
                throw new Error("No character path or JSON provided");
            }
            await directClient.startAgent(character);
            elizaLogger.info(`${character.name} started`);

            res.json({
                id: character.id,
                character: character,
            });
        } catch (e) {
            elizaLogger.error(`Error parsing character: ${e}`);
            res.status(400).json({
                error: e.message,
            });
            return;
        }
    });

    router.post("/agents/:agentId/stop", async (req, res) => {
        const agentId = req.params.agentId;
        console.log("agentId", agentId);
        const agent: AgentRuntime = agents.get(agentId);

        if (agent) {
            try {
                // First stop the agent runtime which will stop all clients
                await agent.stop();

                // Then unregister the agent from the direct client
                directClient.unregisterAgent(agent);

                res.json({ success: true });
            } catch (error) {
                elizaLogger.error(`Error stopping agent ${agentId}:`, error);
                res.status(500).json({
                    error: "Failed to stop agent",
                    details: error.message,
                });
            }
        } else {
            res.status(404).json({ error: "Agent not found" });
        }
    });

    router.post("/approve/action", async (req, res) => {
        elizaLogger.info("Approving action with body", req.body);
        const { agentId, type } = req.body;

        if (!agentId) {
            elizaLogger.error("AgentId is required", { agentId });
            res.status(400).json({ error: "AgentId is required" });
            return;
        }

        if (!type) {
            elizaLogger.error("Type is required", { type });
            res.status(400).json({ error: "Type is required" });
            return;
        }

        const agent = agents.get(agentId);

        if (!agent) {
            elizaLogger.error("Agent not found", { agentId });
            res.status(404).json({
                error: "Agent not found, make sure it is started",
            });
            return;
        }

        // Get the Twitter client instance from the agent's clients
        const twitterClient = agent.clients["twitter"];

        if (!twitterClient) {
            elizaLogger.error("Agent does not have Twitter capabilities", {
                agentId,
            });
            res.status(400).json({
                error: "This agent does not have Twitter capabilities",
            });

            return;
        }

        elizaLogger.info("Approving action:", type);
        try {
            // Use the post client to handle the tweet
            let posted = null;
            try {
                const { postContent, postId } = req.body;
                switch (type) {
                    case "post":
                        posted =
                            await twitterClient.manager.post.sendTweetFromApi(
                                postContent
                            );
                        break;
                    case "reply":
                        posted =
                            await twitterClient.manager.post.sendTweetFromApi(
                                postContent,
                                postId
                            );
                        break;
                    case "repost":
                        posted =
                            await twitterClient.manager.post.sendRepostFromApi(
                                postId
                            );
                        break;
                    case "like":
                        posted =
                            await twitterClient.manager.post.sendLikeFromApi(
                                postId
                            );
                        break;
                }
            } catch (error) {
                elizaLogger.error("Error posting tweet", {
                    error: error.message,
                    agentId,
                });
                res.status(500).json({ error: "Failed to post tweet" });
                return;
            }

            if (posted.success) {
                elizaLogger.info("Action approved and posted successfully");
                res.status(200).json({
                    success: true,
                    tweetId: posted.rest_id,
                });
                return;
            } else {
                elizaLogger.error("Failed to post action", {
                    postContent: req.body.postContent,
                    posted: posted,
                });
                res.status(500).json({ error: "Failed to post action" });
                return;
            }
        } catch (error) {
            elizaLogger.error("Error approving action", {
                error: error.message,
                agentId,
            });

            res.status(500).json({
                error: "Error approving action",
                details: error.message,
            });
            return;
        }
    });

    // router.post("/update/:agentId/behavior-settings", async (req, res) => {
    //     const { agentId } = req.params;
    //     const behaviorSettings = req.body as BehaviorSettings;
    //     const agent = agents.get(agentId);
    //     if (!agent) {
    //         res.status(404).json({ error: "Agent not found" });
    //         return;
    //     }

    //     elizaLogger.info("Lets try to find behavior settings: ");
    //     elizaLogger.info(
    //         `1: ${agent.character.behaviorSettings.likeFrequency.min}`
    //     );
    //     elizaLogger.info(
    //         `2: ${agent.clients["twitter"].runtime.behaviorSettings.likeFrequency.min}`
    //     );

    //     agent.character.behaviorLimits = behaviorSettings;
    //     await agent.save();
    //     res.json({ success: true });
    // });

    return router;
}
