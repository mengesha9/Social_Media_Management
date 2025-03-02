import Together from "together-ai";
import { AgentLogger } from "./utils/logger.js";

export class BaseAgent {
  constructor() {
    this.together = new Together();
    this.maxRetries = 3;
    this.logger = new AgentLogger(this.constructor.name);
  }

  cleanResponse(content) {
    // Remove markdown code block markers if present
    content = content.replace(/^```(?:json)?\n/, "").replace(/\n```$/, "");

    // Ensure we have a valid JSON object
    content = content.trim();
    if (!content.startsWith("{") || !content.endsWith("}")) {
      throw new Error("Response is not a valid JSON object");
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
            }
          });
        }

        const messages = [
          {
            role: "system",
            content: `${this.getSystemPrompt()}

IMPORTANT: You must respond with a valid JSON object following this exact format:

{
  "${Object.keys(schema.properties)[0]}": [
    "item1",
    "item2",
    "item3"
  ]
}

Rules:
1. Use ONLY double quotes for strings and keys
2. Include ONLY the JSON object, no other text
3. Do not include \`\`\` or 'json' markers
4. End arrays with proper commas
5. Ensure all strings are properly quoted
6. Match the exact field name specified above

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
          model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
          messages,
          max_tokens: 2000,
          temperature: 0.7,
          top_p: 0.9,
          frequency_penalty: 0.5,
          response_format: { type: "json_object" },
        });

        try {
          this.logger.info("Parsing response");
          let content = response.choices[0].message.content;

          // Clean and validate the response
          content = this.cleanResponse(content);

          const result = JSON.parse(content);

          // Validate against schema if provided
          if (schema) {
            // Basic schema validation
            for (const required of schema.required || []) {
              if (!(required in result)) {
                throw new Error(`Missing required field: ${required}`);
              }
            }
          }

          this.logger.success("Successfully generated and parsed content");
          return result;
        } catch (parseError) {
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
  }

  getSystemPrompt() {
    throw new Error("getSystemPrompt must be implemented by subclass");
  }

  buildPrompt(username, profile, topTweets, recentTweets) {
    throw new Error("buildPrompt must be implemented by subclass");
  }
}
