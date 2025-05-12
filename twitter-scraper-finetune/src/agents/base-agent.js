import Together from "together-ai";
import { AgentLogger } from "./utils/logger.js";
import dotenv from "dotenv";

// Ensure environment variables are loaded
dotenv.config();

export class BaseAgent {
  constructor() {
    if (!process.env.TOGETHER_API_KEY) {
      throw new Error("TOGETHER_API_KEY environment variable is not set");
    }

    this.together = new Together({
      apiKey: process.env.TOGETHER_API_KEY,
    });
    this.maxRetries = 3;
    this.logger = new AgentLogger(this.constructor.name);

    // Default configuration for all agents
    this.config = {
      model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
      max_tokens: 3000,
      temperature: 0.7,
      top_p: 0.9,
      frequency_penalty: 0.5,
      response_format: { type: "json_object" },
    };

    this.optimizeForAgentType();
  }

  optimizeForAgentType() {
    const agentName = this.constructor.name;
    const agentConfigs = {
      LoreAgent: { max_tokens: 4000, temperature: 0.4 },
      StyleAgent: { max_tokens: 3000, temperature: 0.75 },
      MessageExamplesAgent: { max_tokens: 4000, temperature: 0.4, top_p: 0.8 },
      PeopleAgent: { temperature: 0.6, max_tokens: 3000 },
      TopicsAgent: { temperature: 0.6, max_tokens: 3000 },
    };

    if (agentConfigs[agentName]) {
      Object.assign(this.config, agentConfigs[agentName]);
    }
  }

  cleanResponse(content) {
    content = content.replace(/```json|```/g, "").trim();
    if (content.startsWith("\n")) content = content.substring(1);

    if (this.constructor.name === "MessageExamplesAgent") {
      try {
        content = content.substring(
          content.indexOf("{"),
          content.lastIndexOf("}") + 1
        );

        const firstResponse = content.indexOf('{"messageExamples"');
        if (firstResponse !== -1) {
          content = content.substring(firstResponse);
          const lastBrace = content.lastIndexOf("}");
          if (lastBrace !== -1) {
            content = content.substring(0, lastBrace + 1);
          }
        }

        // Fix escaping in fields
        ["content", "user"].forEach((field) => {
          content = content.replace(
            new RegExp(`("${field}"\\s*:\\s*)"([^"]*)"(?=\\s*[,}])`, "g"),
            (match, prefix, text) => {
              return `${prefix}"${text.replace(/"/g, '\\"')}"`;
            }
          );
        });

        content = content.replace(/\}\s*\{/g, "},{");
        content = content.replace(/\n\s*\n/g, "\n");
        content = content.replace(/\[\s*\n\s*\{/g, "[{");
        content = content.replace(/\}\s*\n\s*\]/g, "}]");
      } catch (e) {
        this.logger.error("Failed to fix messageExamples array", e);
      }
    }

    // Standard JSON fixes
    content = content.replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":');
    content = content.replace(/:\s*'([^']*)'/g, ':"$1"');
    content = content.replace(/,\s*[}\]]/g, (m) => m.charAt(m.length - 1));
    content = content.replace(/:\s*"/g, ':"');
    content = content.replace(/"\s*,/g, '",');
    content = content.replace(/[\u0000-\u001F\u007F-\u009F]/g, "");

    if (!content.startsWith("{")) content = "{" + content;
    if (!content.endsWith("}")) content += "}";

    return content;
  }

  async generate(username, profile, topTweets, recentTweets, schema) {
    let lastError = null;
    this.logger.start(`Generating content for user: ${username}`);

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        this.logger.attempt(attempt, this.maxRetries);

        // Build schema example dynamically
        let schemaExample = this.buildSchemaExample(schema);

        // Add specialized formatting instructions for specific agents
        const specialAgents = ["MessageExamplesAgent", "LoreAgent"];
        let systemPromptAddition = specialAgents.includes(this.constructor.name)
          ? "\nCRITICAL JSON FORMATTING RULES:\n1. Use ONLY double quotes (\") for all strings and property names\n2. Do NOT use single quotes (') anywhere in the JSON\n3. Do NOT use special characters or control characters in strings\n4. Make sure all strings are properly escaped\n5. Each object must have the required properties and nothing else\n6. Each array item must be separated by a comma\n7. The last item in an array must NOT have a trailing comma\n8. The JSON must be complete and properly closed with all brackets matched"
          : "";

        const messages = [
          {
            role: "system",
            content: `${this.getSystemPrompt()}${systemPromptAddition}

IMPORTANT: You must respond with a valid JSON object following this exact format:

${JSON.stringify(schemaExample, null, 2)}

Rules:
1. Use ONLY double quotes for strings and keys
2. Include ONLY the JSON object, no other text
3. Do not include \`\`\` or 'json' markers
4. End arrays with proper commas
5. Ensure all strings are properly quoted
6. Match the exact field name specified above
7. Follow the exact structure shown above

Example of valid response:
${JSON.stringify(schemaExample, null, 2)}`,
          },
          {
            role: "user",
            content: this.buildPrompt(
              username,
              profile,
              topTweets,
              recentTweets
            ),
          },
        ];

        this.logger.info("Calling Together AI API");
        const response = await this.together.chat.completions.create({
          model: this.config.model,
          messages,
          max_tokens: this.config.max_tokens,
          temperature: this.config.temperature,
          top_p: this.config.top_p,
          frequency_penalty: this.config.frequency_penalty,
          response_format: this.config.response_format,
        });

        try {
          this.logger.info("Parsing response");
          let content = response.choices[0].message.content;
          content = this.cleanResponse(content);

          // Apply specialized recovery for problem agents
          const result = await this.parseAndRecoverContent(content);

          // Basic schema validation if schema is provided
          if (schema && result) {
            this.validateAgainstSchema(result, schema);
          }

          this.logger.success("Successfully generated and parsed content");
          return result;
        } catch (parseError) {
          lastError = new Error(
            `Invalid JSON response from ${this.constructor.name}: ${parseError.message}`
          );
          this.logger.error("Failed to parse JSON response", parseError);

          if (attempt === this.maxRetries) throw lastError;

          const nextAttemptDelay = Math.pow(2, attempt) * 1000;
          this.logger.retrying(parseError, nextAttemptDelay);
          await new Promise((resolve) => setTimeout(resolve, nextAttemptDelay));
        }
      } catch (error) {
        lastError = error;
        this.logger.error("API call failed", error);

        if (attempt === this.maxRetries) {
          throw new Error(
            `${this.constructor.name} failed after ${this.maxRetries} attempts: ${error.message}`
          );
        }

        const nextAttemptDelay = Math.pow(2, attempt) * 1000;
        this.logger.retrying(error, nextAttemptDelay);
        await new Promise((resolve) => setTimeout(resolve, nextAttemptDelay));
      }
    }

    throw (
      lastError ||
      new Error(
        `${this.constructor.name} failed after ${this.maxRetries} attempts`
      )
    );
  }

  async parseAndRecoverContent(content) {
    try {
      // First try standard parsing
      return JSON.parse(content);
    } catch (parseError) {
      // Agent-specific recovery attempts
      if (this.constructor.name === "MessageExamplesAgent") {
        return this.recoverMessageExamples(content);
      } else if (this.constructor.name === "LoreAgent") {
        const result = this.extractLoreItems(content);
        if (result && result.lore && result.lore.length > 0) {
          return result;
        }
      } else if (this.constructor.name === "PeopleAgent") {
        const peopleMatches = content.match(/"[^"]+"/g);
        if (peopleMatches && peopleMatches.length > 0) {
          return { people: peopleMatches.map((p) => p.replace(/^"|"$/g, "")) };
        }
      } else if (this.constructor.name === "StyleAgent") {
        return this.recoverStyleObject(content);
      }

      // If all recovery attempts fail, rethrow the original error
      throw parseError;
    }
  }

  recoverStyleObject(content) {
    const allMatch = content.match(/"all"\s*:\s*\[[\s\S]*?\]/);
    const chatMatch = content.match(/"chat"\s*:\s*\[[\s\S]*?\]/);
    const postMatch = content.match(/"post"\s*:\s*\[[\s\S]*?\]/);

    if (allMatch && chatMatch && postMatch) {
      const newContent = `{"style":{${allMatch[0]},${chatMatch[0]},${postMatch[0]}}}`;
      const cleanContent = newContent
        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":')
        .replace(/:\s*'([^']*)'/g, ':"$1"')
        .replace(/",\s*[}\]]/g, (m) => m.charAt(0) + m.charAt(m.length - 1));

      try {
        return JSON.parse(cleanContent);
      } catch (e) {
        this.logger.error("Style recovery failed", e);
        return { style: { all: [], chat: [], post: [] } };
      }
    }
    return { style: { all: [], chat: [], post: [] } };
  }

  recoverMessageExamples(content) {
    // Try using regex to extract conversations
    const regex = /"user"\s*:\s*"([^"]+)"\s*,\s*"content"\s*:\s*"([^"]*)"/g;
    let matches = [];
    let match;

    while ((match = regex.exec(content)) !== null) {
      matches.push({
        user: match[1],
        content: match[2],
      });
    }

    if (matches.length > 0) {
      this.logger.info(`Found ${matches.length} message pairs`);
      return { messageExamples: matches };
    }

    // Secondary recovery method using the recoverMessageExamplesFromText function
    const recoveredMessages = this.recoverMessageExamplesFromText(content);
    if (recoveredMessages.length > 0) {
      return { messageExamples: recoveredMessages };
    }

    return { messageExamples: [] };
  }

  extractLoreItems(content) {
    const loreItems = [];
    const loreArrayMatch = content.match(/"lore"\s*:\s*\[([\s\S]*?)\]/);

    if (loreArrayMatch) {
      // Extract quoted text from the array
      const arrayContent = loreArrayMatch[1];
      const quotedItemsRegex = /"([^"]+)"/g;
      let itemMatch;

      while ((itemMatch = quotedItemsRegex.exec(arrayContent)) !== null) {
        loreItems.push(itemMatch[1]);
      }
    } else {
      // Fallback: look for any quoted text that seems like lore
      const quotedTextRegex = /"([^"]{20,})"/g;
      let match;

      while ((match = quotedTextRegex.exec(content)) !== null) {
        if (
          !match[1].includes(":") &&
          !match[1].includes("{") &&
          !match[1].includes("}")
        ) {
          loreItems.push(match[1]);
        }
      }
    }

    // Remove duplicates
    const uniqueLoreItems = [...new Set(loreItems)].filter(
      (item) => item.length > 20
    );
    return uniqueLoreItems.length > 0 ? { lore: uniqueLoreItems } : null;
  }

  buildSchemaExample(schema) {
    if (!schema?.properties) return {};

    const example = {};

    Object.entries(schema.properties).forEach(([key, value]) => {
      if (value.type === "array") {
        example[key] = ["example_item_1", "example_item_2"];
      } else if (value.type === "object") {
        example[key] = this.buildNestedObject(value);
      } else {
        example[key] = "example_value";
      }
    });

    return example;
  }

  buildNestedObject(schema) {
    if (!schema.properties) return { example_key: "example_value" };

    const obj = {};
    Object.entries(schema.properties).forEach(([key, value]) => {
      if (value.type === "array") {
        obj[key] = ["example_item_1", "example_item_2"];
      } else if (value.type === "object") {
        obj[key] = this.buildNestedObject(value);
      } else {
        obj[key] = "example_value";
      }
    });

    return obj;
  }

  validateAgainstSchema(result, schema) {
    // Basic validation for required fields
    for (const required of schema.required || []) {
      if (!(required in result)) {
        throw new Error(`Missing required field: ${required}`);
      }
    }
  }

  recoverMessageExamplesFromText(text) {
    if (!text) return [];

    try {
      // Try to extract user and content pairs using regex
      const regex =
        /user:?\s*["']?([^"',\n]+)["']?[,\s]*content:?\s*["']?([^"']+)["']?/gi;
      const matches = [];
      let match;

      while ((match = regex.exec(text)) !== null) {
        if (match[1] && match[2]) {
          matches.push({
            user: match[1].trim(),
            content: match[2].trim(),
          });
        }
      }

      if (matches.length > 0) return matches;

      // Try to extract messageExamples format
      if (
        text.includes("messageExamples") &&
        (text.includes("[") || text.includes("{"))
      ) {
        let examplesSection = text.split("messageExamples")[1];
        const startIdx =
          examplesSection.indexOf("[") !== -1
            ? examplesSection.indexOf("[")
            : examplesSection.indexOf("{");

        if (startIdx !== -1) {
          examplesSection = examplesSection.slice(startIdx);
          // Find closing bracket
          const closeChar = examplesSection[0] === "[" ? "]" : "}";
          let openCount = 1;
          let closeIdx = -1;

          for (let i = 1; i < examplesSection.length; i++) {
            if (examplesSection[i] === examplesSection[0]) openCount++;
            if (examplesSection[i] === closeChar) openCount--;

            if (openCount === 0) {
              closeIdx = i;
              break;
            }
          }

          if (closeIdx !== -1) {
            try {
              const parsed = JSON.parse(examplesSection.slice(0, closeIdx + 1));
              if (Array.isArray(parsed)) return parsed;
            } catch (e) {
              this.logger.error(
                `Failed to parse extracted JSON section: ${e.message}`
              );
            }
          }
        }
      }
    } catch (e) {
      this.logger.error(`Error in recovery function: ${e.message}`);
    }

    return [];
  }

  getSystemPrompt() {
    throw new Error("getSystemPrompt must be implemented by subclass");
  }

  buildPrompt(username, profile, topTweets, recentTweets) {
    throw new Error("buildPrompt must be implemented by subclass");
  }
}
