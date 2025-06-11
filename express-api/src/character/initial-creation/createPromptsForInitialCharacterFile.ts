import { z } from "zod";
import { createAdjectivesPrompt } from "./prompts/adjectives-prompt";
import { createBioPrompt } from "./prompts/bio-prompt";
import { createKnowledgePrompt } from "./prompts/knowledge-prompt";
import { createLorePrompt } from "./prompts/lore-prompt";
import { createMessageExamplesPrompt } from "./prompts/message-example-prompt";
import { createAllStylePrompt } from "./prompts/style-all-prompt";
import { createChatStylePrompt } from "./prompts/style-chat-prompt";
import { createPostStylePrompt } from "./prompts/style-post-prompt";
import { createTopicsPrompt } from "./prompts/topics-prompt";
import {
  createCharacterSystemPrompt,
  systemPromptSchema,
} from "./prompts/system-character-prompt";
import zodToJsonSchema from "zod-to-json-schema";

const baseSchema = z.array(z.string());
const baseJson = zodToJsonSchema(baseSchema, {
  target: "openAi",
});

const adjectivesSchema = z.array(
  z.object({
    item: z.string(),
    reference: z.array(z.string()),
  })
);

const adjectivesJson = zodToJsonSchema(adjectivesSchema, {
  target: "openAi",
});

const messageExamplesSchema = z.array(
  z.array(
    z.object({
      name: z.string(),
      content: z.object({
        text: z.string(),
      }),
    })
  )
);

const messageExamplesJson = zodToJsonSchema(messageExamplesSchema, {
  target: "openAi",
});

const adjectivesSystemPrompt = `Only respond with valid JSON. Do not include any explanation or commentary. Do not include any special characters surrounding the JSON strings. Do not add headers or titles indicating where content is. For each adjective example given, you must include at least 5 real tweets that demonstrate that adjective. You may use the same example tweet in multiple adjectives if the tweet demonstrates all adjectives.`;

const systemPrompt = `Only respond with valid JSON. Do not include any explanation or commentary. Do not add headers or titles indicating where content is. Do not include any special characters surrounding the JSON strings.`;

// const stringSystemListFormatPrompt = `For all responses in this conversation, your responses must always be a JSON list of strings (string[]). There should be no newline characters (\n), and no special characters. Example response: ["This is the first item in the response", "This is the second item in the response", "This is the third item"]`
// const messageExamplesFormatPrompt = `For all responses in this conversation, your responses must always be a JSON list of lists of objects (object[][]). There should be no newline characters (\n), and no special characters. VALID Example format (this is exactly how your entire response should be structured):

// [
//    [
//       {
//          "name": "other_user",
//          "content": {
//             "text": "Some initial message from the other user"
//          }
//       },
//       {
//          "name": "TARGET_USER",
//          "content": {
//             "text": "The response from the target user"
//          }
//       }
//    ],
//    [
//       {
//          "name": "other_user",
//          "content": {
//             "text": "Some initial message from the other user"
//          }
//       },
//       {
//          "name": "TARGET_USER",
//          "content": {
//             "text": "The response from the target user"
//          }
//       }
//    ],
//    [
//       {
//          "name": "other_user",
//          "content": {
//             "text": "Some initial message from the other user"
//          }
//       },
//       {
//          "name": "TARGET_USER",
//          "content": {
//             "text": "The response from the target user"
//          }
//       }
//    ],
//    [
//       {
//          "name": "other_user",
//          "content": {
//             "text": "Some initial message from the other user"
//          }
//       },
//       {
//          "name": "TARGET_USER",
//          "content": {
//             "text": "The response from the target user"
//          }
//       }
//    ]
// ]`

export const createPromptsForInitialCharacterFile = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string;
    accountName: string;
  }
) => {
  return {
    messageExamplesPrompt: {
      schema: messageExamplesJson,
      system: systemPrompt,
      content: createMessageExamplesPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    bioPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createBioPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    lorePrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createLorePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    adjectivesPrompt: {
      schema: adjectivesJson,
      system: adjectivesSystemPrompt,
      content: createAdjectivesPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    knowledgePrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createKnowledgePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    topicsPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createTopicsPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    stylePostPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createPostStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    styleChatPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createChatStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    styleAllPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createAllStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    systemCharacterPrompt: {
      schema: systemPromptSchema,
      system: systemPrompt,
      content: createCharacterSystemPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
  };
};
