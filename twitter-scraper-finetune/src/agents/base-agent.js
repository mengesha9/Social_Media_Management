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
      model: "meta-llama/Meta-Llama-3-8B-Instruct-Turbo",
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

    if (agentName === "LoreAgent") {
      this.config.max_tokens = 4000;
      this.config.temperature = 0.4;
      this.config.top_p = 0.9;
      this.config.frequency_penalty = 0.5;
    } else if (agentName === "StyleAgent") {
      this.config.max_tokens = 3000;
      this.config.temperature = 0.75;
    } else if (agentName === "MessageExamplesAgent") {
      this.config.max_tokens = 4000;
      this.config.temperature = 0.4;
      this.config.top_p = 0.8;
      this.config.frequency_penalty = 0.5;
    } else if (agentName === "PeopleAgent" || agentName === "TopicsAgent") {
      this.config.temperature = 0.6;
      this.config.max_tokens = 3000;
    }
  }

  cleanResponse(content) {
    // Remove any markdown code block indicators
    content = content.replace(/```json/g, "").replace(/```/g, "");

    // Remove any leading/trailing whitespace
    content = content.trim();

    // If the content starts with a newline, remove it
    if (content.startsWith("\n")) {
      content = content.substring(1);
    }

    // Enhanced JSON fixing for MessageExamplesAgent
    if (this.constructor.name === "MessageExamplesAgent") {
      try {
        // Remove any text before the first { and after the last }
        content = content.substring(
          content.indexOf("{"),
          content.lastIndexOf("}") + 1
        );

        // Remove any duplicate response text
        const firstResponse = content.indexOf('{"messageExamples"');
        if (firstResponse !== -1) {
          content = content.substring(firstResponse);
          const lastBrace = content.lastIndexOf("}");
          if (lastBrace !== -1) {
            content = content.substring(0, lastBrace + 1);
          }
        }

        // Properly escape quotes in message content
        content = content.replace(
          /("content"\s*:\s*)"([^"]*)"(?=\s*[,}])/g,
          (match, prefix, text) => {
            // Escape any quotes in the content text
            const escapedText = text.replace(/"/g, '\\"');
            return `${prefix}"${escapedText}"`;
          }
        );

        // Properly escape quotes in user field
        content = content.replace(
          /("user"\s*:\s*)"([^"]*)"(?=\s*[,}])/g,
          (match, prefix, text) => {
            // Escape any quotes in the user text
            const escapedText = text.replace(/"/g, '\\"');
            return `${prefix}"${escapedText}"`;
          }
        );

        // Fix any malformed JSON structure
        content = content.replace(/\}\s*\{/g, "},{");
        content = content.replace(/\n\s*\n/g, "\n");

        // Ensure proper array formatting
        content = content.replace(/\[\s*\n\s*\{/g, "[{");
        content = content.replace(/\}\s*\n\s*\]/g, "}]");
      } catch (e) {
        this.logger.error("Failed to fix messageExamples array", e);
      }
    }

    // Fix common JSON issues
    content = content.replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":'); // Ensure property names are quoted
    content = content.replace(/:\s*'([^']*)'/g, ':"$1"'); // Replace single-quoted values with double-quoted
    content = content.replace(/,\s*}/g, "}"); // Remove trailing commas in objects
    content = content.replace(/,\s*]/g, "]"); // Remove trailing commas in arrays
    content = content.replace(/:\s*"/g, ':"'); // Fix spacing after colons
    content = content.replace(/"\s*,/g, '",'); // Fix spacing before commas

    // Remove any control characters that might cause JSON parsing issues
    content = content.replace(/[\u0000-\u001F\u007F-\u009F]/g, "");

    // Ensure the content starts with { and ends with }
    if (!content.startsWith("{")) {
      content = "{" + content;
      this.logger.warn("Added missing opening brace to JSON");
    }

    if (!content.endsWith("}")) {
      content = content + "}";
      this.logger.warn("Added missing closing brace to JSON");
    }

    return content;
  }

  async generate(username, profile, topTweets, recentTweets, schema) {
    let lastError = null;
    this.logger.start(`Generating content for user: ${username}`);

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        this.logger.attempt(attempt, this.maxRetries);
        this.logger.info("Building messages");

        // Build the schema example based on the provided schema
        let schemaExample = {};
        if (schema?.properties) {
          Object.entries(schema.properties).forEach(([key, value]) => {
            if (value.type === "array") {
              schemaExample[key] = ["example_item_1", "example_item_2"];
            } else if (value.type === "object") {
              schemaExample[key] = {
                example_key: "example_value",
              };

              // If the object has properties, add them to the example
              if (value.properties) {
                schemaExample[key] = {};
                Object.entries(value.properties).forEach(
                  ([nestedKey, nestedValue]) => {
                    if (nestedValue.type === "array") {
                      schemaExample[key][nestedKey] = [
                        "example_item_1",
                        "example_item_2",
                      ];
                    } else if (nestedValue.type === "object") {
                      schemaExample[key][nestedKey] = {
                        example_key: "example_value",
                      };
                    } else {
                      schemaExample[key][nestedKey] = "example_value";
                    }
                  }
                );
              }
            }
          });
        }

        // Add special instructions for MessageExamplesAgent and LoreAgent
        let systemPromptAddition = "";
        if (
          this.constructor.name === "MessageExamplesAgent" ||
          this.constructor.name === "LoreAgent"
        ) {
          systemPromptAddition = `
CRITICAL JSON FORMATTING RULES:
1. Use ONLY double quotes (") for all strings and property names
2. Do NOT use single quotes (') anywhere in the JSON
3. Do NOT use special characters or control characters in strings
4. Make sure all strings are properly escaped
5. Each object must have the required properties and nothing else
6. Each array item must be separated by a comma
7. The last item in an array must NOT have a trailing comma
8. The JSON must be complete and properly closed with all brackets matched`;
        }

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

        // Use the optimized configuration for this agent type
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

          // Clean and validate the response
          content = this.cleanResponse(content);

          // Specialized handling for specific agent types that often have JSON issues
          if (this.constructor.name === "MessageExamplesAgent") {
            // Try to manually extract and reconstruct message examples
            const result = this.extractMessageExamples(content);
            if (
              result &&
              result.messageExamples &&
              result.messageExamples.length >= 4
            ) {
              this.logger.info(
                `Successfully extracted ${result.messageExamples.length} message examples`
              );
              return result;
            }
          }

          if (this.constructor.name === "LoreAgent") {
            // Try to manually extract and reconstruct lore items
            const result = this.extractLoreItems(content);
            if (result && result.lore && result.lore.length >= 15) {
              this.logger.info(
                `Successfully extracted ${result.lore.length} lore items`
              );
              return result;
            }
          }

          let result;
          try {
            result = JSON.parse(content);
          } catch (parseError) {
            // Enhanced recovery for problematic agents
            if (
              this.constructor.name === "MessageExamplesAgent" ||
              this.constructor.name === "LoreAgent" ||
              this.constructor.name === "StyleAgent"
            ) {
              this.logger.error(
                "Initial JSON parsing failed, attempting recovery"
              );

              // Try to fix common JSON issues with a more aggressive approach
              try {
                // For MessageExamplesAgent, try to extract and rebuild the message examples array
                if (this.constructor.name === "MessageExamplesAgent") {
                  // Extract all objects that look like message examples
                  const messageRegex =
                    /{[\s\S]*?"user"[\s\S]*?"content"[\s\S]*?}/g;
                  const messageMatches = content.match(messageRegex);

                  if (messageMatches && messageMatches.length > 0) {
                    // Parse each message individually and rebuild the array
                    const validMessages = [];

                    for (const msgText of messageMatches) {
                      try {
                        // Clean up each individual message object
                        let cleanMsg = msgText.replace(
                          /(['"])?([a-zA-Z0-9_]+)(['"])?:/g,
                          '"$2":'
                        );
                        cleanMsg = cleanMsg.replace(/:\s*'([^']*)'/g, ':"$1"');
                        cleanMsg = cleanMsg.replace(/\\+"/g, '\\"'); // Fix escaped quotes

                        // Try to parse it
                        const msgObj = JSON.parse(cleanMsg);
                        if (msgObj.user && msgObj.content) {
                          validMessages.push({
                            user: msgObj.user,
                            content: msgObj.content,
                          });
                        }
                      } catch (e) {
                        // Skip invalid messages
                        continue;
                      }
                    }

                    // If we found valid messages, construct a new content with them
                    if (validMessages.length >= 4) {
                      result = {
                        messageExamples: validMessages,
                      };
                      this.logger.info(
                        `Recovery successful - rebuilt array with ${validMessages.length} valid messages`
                      );
                    } else {
                      throw new Error(
                        `Could only recover ${validMessages.length} valid messages, need at least 4`
                      );
                    }
                  } else {
                    throw new Error(
                      "Could not find message objects in response"
                    );
                  }
                }
                // For LoreAgent, try to extract and rebuild the lore array
                else if (this.constructor.name === "LoreAgent") {
                  // Extract each lore item individually
                  const loreRegex = /"([^"]*?)"/g;
                  const matches = content.match(loreRegex);

                  if (matches && matches.length > 0) {
                    // Filter out property names and keep only string values that look like lore items
                    const loreItems = matches
                      .map((match) => match.slice(1, -1)) // Remove quotes
                      .filter(
                        (item) => item.length > 20 && !item.includes('":"')
                      ); // Likely lore items

                    if (loreItems.length >= 15) {
                      result = {
                        lore: loreItems,
                      };
                      this.logger.info(
                        `Recovery successful - extracted ${loreItems.length} lore items`
                      );
                    } else {
                      throw new Error(
                        `Could only extract ${loreItems.length} lore items, need at least 15`
                      );
                    }
                  } else {
                    throw new Error("Could not find lore items in response");
                  }
                }
                // For StyleAgent, try to extract and rebuild the style object
                else if (this.constructor.name === "StyleAgent") {
                  // Extract sections of the style object
                  const allRegex = /"all"\s*:\s*\[[\s\S]*?\]/;
                  const chatRegex = /"chat"\s*:\s*\[[\s\S]*?\]/;
                  const postRegex = /"post"\s*:\s*\[[\s\S]*?\]/;

                  const allMatch = content.match(allRegex);
                  const chatMatch = content.match(chatRegex);
                  const postMatch = content.match(postRegex);

                  if (allMatch && chatMatch && postMatch) {
                    // Rebuild the style object
                    const newContent = `{
                      "style": {
                        ${allMatch[0]},
                        ${chatMatch[0]},
                        ${postMatch[0]}
                      }
                    }`;

                    // Clean up and parse
                    const cleanContent = newContent
                      .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":')
                      .replace(/:\s*'([^']*)'/g, ':"$1"')
                      .replace(/",\s*}/g, '"}')
                      .replace(/",\s*]/g, '"]');

                    result = JSON.parse(cleanContent);
                    this.logger.info(
                      "Recovery successful - rebuilt style object"
                    );
                  } else {
                    throw new Error(
                      "Could not find all required style sections"
                    );
                  }
                }
              } catch (recoveryError) {
                this.logger.error("Advanced recovery failed", recoveryError);

                // Last-ditch effort - try basic fixes
                content = content.replace(
                  /([{,]\s*)(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g,
                  '$1"$3":'
                ); // Ensure property names are quoted
                content = content.replace(/:\s*'([^']*)'/g, ':"$1"'); // Replace single-quoted values with double-quoted
                content = content.replace(/,\s*}/g, "}"); // Remove trailing commas
                content = content.replace(/,\s*]/g, "]"); // Remove trailing commas in arrays
                content = content.replace(/\n/g, " "); // Remove newlines

                try {
                  result = JSON.parse(content);
                  this.logger.info("Basic recovery successful");
                } catch (basicRecoveryError) {
                  throw parseError; // If all recovery fails, throw the original error
                }
              }
            } else {
              throw parseError;
            }
          }

          // Validate against schema if provided
          if (schema) {
            // Basic schema validation
            for (const required of schema.required || []) {
              if (!(required in result)) {
                const error = `Missing required field: ${required}`;
                console.log(
                  `\n[${this.constructor.name}] Schema Validation Error:`,
                  error
                );
                throw new Error(error);
              }
            }

            // Validate nested properties if they exist
            if (schema.properties) {
              Object.entries(schema.properties).forEach(([key, propSchema]) => {
                if (result[key]) {
                  // Check if the property is supposed to be an object but is an array
                  if (
                    propSchema.type === "object" &&
                    Array.isArray(result[key])
                  ) {
                    // Property is an array but should be an object - will be handled by the agent
                  }

                  // If it's an object and has properties defined, validate those
                  if (
                    propSchema.type === "object" &&
                    propSchema.properties &&
                    !Array.isArray(result[key])
                  ) {
                    Object.entries(propSchema.properties).forEach(
                      ([nestedKey, nestedPropSchema]) => {
                        // Check if required nested property exists
                        if (
                          propSchema.required &&
                          propSchema.required.includes(nestedKey) &&
                          (!result[key][nestedKey] ||
                            (nestedPropSchema.type === "array" &&
                              result[key][nestedKey].length <
                                (nestedPropSchema.minItems || 0)))
                        ) {
                          const error = `Invalid or missing nested property: ${key}.${nestedKey}`;
                          console.log(
                            `\n[${this.constructor.name}] Schema Validation Error: ${error} (Expected minItems: ${nestedPropSchema.minItems}, Got: ${result[key][nestedKey] ? result[key][nestedKey].length : 0})`
                          );
                        }
                      }
                    );
                  }
                }
              });
            }
          }

          this.logger.success("Successfully generated and parsed content");
          console.log(
            `\n[${this.constructor.name}] Success: Content parsed and validated successfully`
          );
          return result;
        } catch (parseError) {
          // Log the raw API response only when there's a failure
          console.log(
            `\n[${this.constructor.name}] Raw API Response (ERROR):`,
            response.choices[0].message.content
          );

          lastError = new Error(
            `Invalid JSON response from ${this.constructor.name}: ${parseError.message}\nResponse: ${response.choices[0].message.content}`
          );
          this.logger.error("Failed to parse JSON response", parseError);
          if (attempt === this.maxRetries) throw lastError;

          const nextAttemptDelay = Math.pow(2, attempt) * 1000;
          this.logger.retrying(parseError, nextAttemptDelay);
          await new Promise((resolve) => setTimeout(resolve, nextAttemptDelay));
          continue;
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

  // New helper method for extracting message examples directly
  extractMessageExamples(content) {
    try {
      // First try direct JSON parsing
      try {
        const parsed = JSON.parse(content);
        if (parsed.messageExamples && Array.isArray(parsed.messageExamples)) {
          // Validate and escape quotes in each message
          const validatedExamples = parsed.messageExamples.map((msg) => ({
            user: String(msg.user).replace(/"/g, '\\"'),
            content: String(msg.content).replace(/"/g, '\\"'),
          }));

          if (validatedExamples.length === 4) {
            return { messageExamples: validatedExamples };
          }
        }
      } catch (e) {
        this.logger.warn("Direct JSON parsing failed, attempting recovery");
      }

      // Looking for patterns that might contain message examples
      const userRegex = /"user"\s*:\s*"([^"]*)"/g;
      const contentRegex = /"content"\s*:\s*"([^"]*)"/g;

      const users = [];
      const contents = [];

      let match;
      while ((match = userRegex.exec(content)) !== null) {
        users.push(match[1].replace(/"/g, '\\"'));
      }

      while ((match = contentRegex.exec(content)) !== null) {
        contents.push(match[1].replace(/"/g, '\\"'));
      }

      // If we have equal numbers of users and contents, pair them up
      if (users.length === contents.length && users.length === 4) {
        const messageExamples = [];

        for (let i = 0; i < users.length; i++) {
          messageExamples.push({
            user: users[i],
            content: contents[i],
          });
        }

        return { messageExamples };
      }

      return null;
    } catch (error) {
      this.logger.error("Failed to extract message examples", error);
      return null;
    }
  }

  // New helper method for extracting lore items directly
  extractLoreItems(content) {
    try {
      // Find all strings that might be lore items
      const loreItems = [];

      // Try to match the lore array pattern first
      const loreArrayMatch = content.match(/"lore"\s*:\s*\[([\s\S]*?)\]/);

      if (loreArrayMatch) {
        // Split the array content by commas, but avoid splitting within quotes
        const arrayContent = loreArrayMatch[1];
        let inQuote = false;
        let currentItem = "";
        let items = [];

        // Manually parse the array
        for (let i = 0; i < arrayContent.length; i++) {
          const char = arrayContent[i];

          if (char === '"' && (i === 0 || arrayContent[i - 1] !== "\\")) {
            inQuote = !inQuote;
          }

          currentItem += char;

          if (char === "," && !inQuote) {
            items.push(currentItem.trim());
            currentItem = "";
          }
        }

        if (currentItem.trim()) {
          items.push(currentItem.trim());
        }

        // Process each item
        items.forEach((item) => {
          // Extract the quoted text from each item
          const match = item.match(/"([\s\S]*?)"/);
          if (match) {
            loreItems.push(match[1]);
          }
        });
      }

      // If we couldn't extract from the array pattern, try a more aggressive approach
      if (loreItems.length < 15) {
        // Look for quoted text that's likely to be lore items
        const quotedTextRegex = /"([^"]{20,})"/g;
        let match;

        while ((match = quotedTextRegex.exec(content)) !== null) {
          // Skip if it looks like a property name
          if (
            !match[1].includes(":") &&
            !match[1].includes("{") &&
            !match[1].includes("}")
          ) {
            loreItems.push(match[1]);
          }
        }
      }

      // Remove duplicates and filter out very short items
      const uniqueLoreItems = [...new Set(loreItems)].filter(
        (item) => item.length > 20
      );

      if (uniqueLoreItems.length >= 15) {
        return { lore: uniqueLoreItems };
      }

      return null;
    } catch (error) {
      this.logger.error("Failed to extract lore items", error);
      return null;
    }
  }

  getSystemPrompt() {
    throw new Error("getSystemPrompt must be implemented by subclass");
  }

  buildPrompt(username, profile, topTweets, recentTweets) {
    throw new Error("buildPrompt must be implemented by subclass");
  }
}
