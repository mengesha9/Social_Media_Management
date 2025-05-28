import { createAdjectivesPrompt } from "./prompts/adjectives-prompt"
import { createBioPrompt } from "./prompts/bio-prompt"
import { createKnowledgePrompt } from "./prompts/knowledge-prompt"
import { createLorePrompt } from "./prompts/lore-prompt"
import { createMessageExamplesPrompt } from "./prompts/message-example-prompt"
import { createAllStylePrompt } from "./prompts/style-all-prompt"
import { createChatStylePrompt } from "./prompts/style-chat-prompt"
import { createPostStylePrompt } from "./prompts/style-post-prompt"
import { createTopicsPrompt } from "./prompts/topics-prompt"

const stringSystemListFormatPrompt = `For all responses in this conversation, your responses must always be a JSON list of strings (string[]). There should be no newline characters (\n), and no special characters. Example response: ["This is the first item in the response", "This is the second item in the response", "This is the third item"]`
const messageExamplesFormatPrompt = `For all responses in this conversation, your responses must always be a JSON list of lists of objects (object[][]). There should be no newline characters (\n), and no special characters. VALID Example format (this is exactly how your entire response should be structured):

[
   [
      {
         "user": "other_user",
         "content": {
            "text": "Some initial message from the other user"
         }
      },
      {
         "user": "TARGET_USER_NAME",
         "content": {
            "text": "The response from the target user"
         }
      }
   ],
   [
      {
         "user": "other_user",
         "content": {
            "text": "Some initial message from the other user"
         }
      },
      {
         "user": "TARGET_USER_NAME",
         "content": {
            "text": "The response from the target user"
         }
      }
   ],
   [
      {
         "user": "other_user",
         "content": {
            "text": "Some initial message from the other user"
         }
      },
      {
         "user": "TARGET_USER_NAME",
         "content": {
            "text": "The response from the target user"
         }
      }
   ],
   [
      {
         "user": "other_user",
         "content": {
            "text": "Some initial message from the other user"
         }
      },
      {
         "user": "TARGET_USER_NAME",
         "content": {
            "text": "The response from the target user"
         }
      }
   ]
]`

export const createPromptsForInitialCharacterFile = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string
    accountName: string
  }
) => {
  return {
    messageExamplesPrompt: {
      system: messageExamplesFormatPrompt,
      content: createMessageExamplesPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    bioPrompt: {
      system: stringSystemListFormatPrompt,
      content: createBioPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    lorePrompt: {
      system: stringSystemListFormatPrompt,
      content: createLorePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    adjectivesPrompt: {
      system: stringSystemListFormatPrompt,
      content: createAdjectivesPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    knowledgePrompt: {
      system: stringSystemListFormatPrompt,
      content: createKnowledgePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    topicsPrompt: {
      system: stringSystemListFormatPrompt,
      content: createTopicsPrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    stylePostPrompt: {
      system: stringSystemListFormatPrompt,
      content: createPostStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    styleChatPrompt: {
      system: stringSystemListFormatPrompt,
      content: createChatStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
    styleAllPrompt: {
      system: stringSystemListFormatPrompt,
      content: createAllStylePrompt(contentStrings, {
        accountBio,
        accountName,
      }),
    },
  }
}
