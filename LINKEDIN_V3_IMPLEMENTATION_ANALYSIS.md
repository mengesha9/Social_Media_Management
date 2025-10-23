# LinkedIn V3 Content Generation Implementation Analysis

## Executive Summary

This document provides an in-depth analysis of LinkedIn's `postGenerationPromptV3` and `replyGenerationPromptV3` implementation, comparing it to Reddit's current approach. The goal is to enable a one-shot implementation of the same V3 architecture for Reddit.

**Key Finding**: LinkedIn has a sophisticated V3 prompt generation system with modular architecture, LLM-based memory consolidation, and dynamic style selection. Reddit currently uses inline prompt generation with hardcoded rules and no memory consolidation.

---

## Architecture Overview

### LinkedIn V3 Directory Structure

```
linkedin/
├── postGenerationPromptV3/
│   ├── index.ts                    # Orchestrator
│   ├── memory-instructions.ts      # Memory retrieval & LLM consolidation
│   ├── style-and-structure.ts      # Dynamic style generation
│   └── prompt-template.ts          # Final prompt assembly
└── replyGenerationPromptV3/
    ├── index.ts                    # Reply orchestrator
    ├── memory-instructions.ts      # Reply memory consolidation
    ├── style-and-structure.ts      # Reply style generation
    └── prompt-template.ts          # Reply prompt assembly
```

### Reddit Current State

```
reddit/
├── post.ts          # Contains inline prompt generation (~900 lines)
├── interaction.ts   # Contains inline reply/comment prompts
└── client.ts        # Main client orchestration
```

**No V3 structure** - all prompt logic is hardcoded within the action files.

---

## Module-by-Module Breakdown

### 1. Index.ts (Orchestrator)

**Purpose**: Main entry point that coordinates all V3 components

#### LinkedIn Post Implementation

```typescript
// Location: linkedin/postGenerationPromptV3/index.ts
export interface PostGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  agentData: FullLinkedinAgent
  userContent?: string
  minLength?: number
  maxLength?: number
  imageContext?: string
}

export async function buildEnhancedPostGenerationPromptV3(
  params: PostGenerationPromptV3Params,
): Promise<string> {
  const { character, selectedTopic, selectedAdjective, 
          useAllTopicsAndAdjectives, agentData, userContent,
          minLength, maxLength, imageContext } = params

  // PARALLEL EXECUTION - key performance optimization
  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, selectedTopic, selectedAdjective),
    getStyleAndStructureInstructions(character),
  ])

  const prompt = getPromptTemplate({
    character,
    selectedTopic,
    selectedAdjective,
    useAllTopicsAndAdjectives,
    userContent,
    imageContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: minLength || 200,  // LinkedIn default
    maxLength: maxLength || 3000, // LinkedIn default
  })

  return prompt
}
```

**Key Characteristics**:
- Accepts rich context (character, topic, adjective, user content, images)
- Executes memory and style generation in parallel (performance)
- Assembles final prompt from modular components
- LinkedIn-specific defaults: 200-3000 characters

#### LinkedIn Reply Implementation

```typescript
// Location: linkedin/replyGenerationPromptV3/index.ts
interface ReplyGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  originalPost: {
    id: string
    postId: string
    content: string
    authorId: string
    authorName: string
    authorTitle: string
    postedAt: Date
  }
  agentData: FullLinkedinAgent
  topicContext: {
    topic: string
    reasoning: string
    keywords: string[]
  }
  minLength?: number
  maxLength?: number
}

export async function buildEnhancedReplyGenerationPromptV3(
  params: ReplyGenerationPromptV3Params,
): Promise<string> {
  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, topicContext.topic, topicContext.reasoning),
    getStyleAndStructureInstructions(character),
  ])

  const prompt = getPromptTemplate({
    character,
    originalPost,
    topicContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: minLength || 50,   // LinkedIn reply default
    maxLength: maxLength || 1000, // LinkedIn reply default
  })

  return prompt
}
```

**Key Characteristics**:
- Includes original post context (author, title, content, date)
- Topic context with reasoning and keywords
- Shorter defaults for replies: 50-1000 characters

---

### 2. Memory-Instructions.ts (LLM Memory Consolidation)

**Purpose**: Retrieve memories and consolidate them via LLM into concise guidance

#### LinkedIn Post Memory Implementation

```typescript
// Location: linkedin/postGenerationPromptV3/memory-instructions.ts
export async function getMemoryInstructions(
  agentData: FullLinkedinAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  let memorySections: string[] = []

  try {
    // PARALLEL MEMORY RETRIEVAL - critical for performance
    const [fiveRecentPosts, fiveRejectedPosts, fiveRelevantPosts, relevantDocumentKnowledge] =
      await Promise.all([
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 10,
          status: "rejected",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
          query: `Post about ${selectedTopic} with a ${selectedAdjective} tone/perspective`,
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 4, // LinkedIn posts can be longer - 4 most relevant chunks
          orderBy: "relevance",
          query: `${selectedTopic} ${selectedAdjective} professional insights knowledge`,
        }),
      ])

    // Build memory sections with structured tags
    memorySections = [
      `<recent_posts>${fiveRecentPosts.memories.map((m) => m.content).join("\n")}</recent_posts>`,
      `<rejected_posts>${fiveRejectedPosts.memories.map((m) => 
        `${m.content}${m.feedback?.reason ? `Feedback: "${m.feedback.reason}"` : ""}`
      ).join("\n")}</rejected_posts>`,
      `<relevant_posts>${fiveRelevantPosts.memories.map((m) => m.content).join("\n")}</relevant_posts>`,
    ]

    // Document knowledge with importance tags for LinkedIn authority
    if (relevantDocumentKnowledge.memories.length > 0) {
      const docKnowledge = relevantDocumentKnowledge.memories
        .map((memory) => {
          const importanceTag = memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
          const sourceTag = memory.tags?.find((tag) => tag.startsWith("source:"))?.split(":")[1] || "document"
          return `[${importanceTag.toUpperCase()}] ${memory.content} (Source: ${sourceTag})`
        })
        .join("\n")
      memorySections.push(`<document_knowledge>${docKnowledge}</document_knowledge>`)
    }
  } catch (error) {
    console.warn("Failed to retrieve memory context:", error)
  }

  // LLM CONSOLIDATION - reduces tokens and improves signal
  if (memorySections.length > 0) {
    try {
      const memoryPrompt = `You are an assistant consolidating long-form creative and professional writing memory into a short working summary.

INPUT STRUCTURE:
1. "Do not repeat content from these sections:"
   → (Multiple long posts or text samples)
2. "These posts were rejected by the user:"
   → (Posts with attached rejection reasons)
3. "These posts are relevant to the topic:"
   → (Reference posts and why they matter)
4. "Professional context:"
   → (Details about tone, audience, goals, or brand)

TASK:
Read all content carefully and output a single concise paragraph that:
- Summarizes which topics, phrases, and framings to AVOID.
- Summarizes which themes and angles REMAIN RELEVANT but must be approached differently.
- Uses plain, directive English suitable for inclusion in a system prompt.
- Does NOT reference or quote the original text.
- Keeps under 120 words.
- Focuses only on high-signal distinctions (what to avoid, what to emphasize, what's relevant).

OUTPUT FORMAT:
A single paragraph of guidance text — no bullet points, lists, or formatting.

Example output style:
"Do not reuse content about onboarding, setup guides, or claim submission steps. Prior drafts were rejected for being overly generic and self-promotional. Stay focused on under-coded claim detection and multi-payer coordination but present these ideas with fresh examples. Maintain an expert yet conversational tone that emphasizes practical billing insights over marketing language."

MEMORY CONTEXT:
${memorySections.join("\n\n")}`

      const consolidatedMemory = await callLLM(memoryPrompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 200,
        temperature: 0.3,
        maxTimeout: 30000,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine", "memory-consolidation"],
          metadata: { platform: "linkedin", operation: "memory-consolidation" },
          userId: agentData.userId || agentData.id,
        },
      })

      return typeof consolidatedMemory === "string"
        ? consolidatedMemory
        : "No specific memory guidance available."
    } catch (error) {
      console.warn("Failed to consolidate memory with LLM:", error)
      return "No specific memory guidance available."
    }
  }

  return "No specific memory guidance available."
}
```

**Key Features**:
1. **Parallel Memory Queries**: 4 simultaneous searches (recent, rejected, relevant, documents)
2. **Structured Memory Types**:
   - Recent posts (avoid repetition)
   - Rejected posts (learn from feedback)
   - Relevant posts (context matching topic/adjective)
   - Document knowledge (LinkedIn-specific authority)
3. **LLM Consolidation**: Transforms verbose memories into ~120-word directive guidance
4. **Token Efficiency**: Instead of 1000+ words of raw memories, get <200 focused words
5. **Importance Tagging**: Document knowledge includes importance levels (HIGH/MEDIUM/LOW)

#### LinkedIn Reply Memory Implementation

Almost identical to post memory, but:
- Uses `action: "reply"` instead of `action: "post"`
- Different memory sections: `<recent_replies>`, `<rejected_replies>`, `<relevant_replies>`
- Same document knowledge integration
- Same LLM consolidation approach

---

### 3. Style-and-Structure.ts (Dynamic Style Generation)

**Purpose**: Generate dynamic, varied style instructions by randomly selecting post structures and moods

#### LinkedIn Post Style Implementation

```typescript
// Location: linkedin/postGenerationPromptV3/style-and-structure.ts
export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // RANDOMIZED SELECTION - prevents repetitive posts
  const shuffledStructures = [...postStructure].sort(() => 0.5 - Math.random())
  const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 3) // 3-5 structures

  const shuffledMoods = [...postMoods].sort(() => 0.5 - Math.random())
  const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 2) // 2-4 moods

  try {
    const stylePrompt = `You are a LinkedIn content strategist creating personalized style and structure guidelines.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll || "No specific general style requirements"}
- Post-specific style: ${stylePost || "No specific post style requirements"}
- Combined guidelines: ${styleGuidelines || "No specific style guidelines"}

AVAILABLE POST STRUCTURES (select and emphasize 3-5):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 2-4 of these emotional tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized style and structure instructions that:
1. MUST follow all character style requirements (don't break any rules)
2. Emphasize 3-5 of the provided post structures as preferred options
3. Incorporate 2-4 of the selected moods to add emotional variety
4. Add variety and randomness to keep posts interesting
5. Include specific guidance on tone, format, and approach
6. Keep instructions concise but actionable (under 200 words)

OUTPUT FORMAT:
Provide a single paragraph of style and structure guidance that feels natural and specific to this character's voice.

EXAMPLE OUTPUT STYLE:
"Focus on direct insights and data-backed analysis with a conversational yet authoritative tone. Prefer technical breakdowns and framework reveals, but occasionally use story-driven posts for emotional connection. Vary between analytical and reflective moods - sometimes be methodical and systematic, other times be more introspective and contemplative. Use 2-3 focused bullet points for complex topics, flowing paragraphs for personal insights. Start with specific observations or metrics, end with actionable takeaways. Avoid generic motivational language - stay grounded in practical expertise."

Generate instructions that feel authentic to this character's established style while adding strategic variety.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "small",
      maxTokens: 300,
      temperature: 0.7, // Higher temperature for variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-structure-generation"],
        metadata: { platform: "linkedin", operation: "style-structure-generation" },
        userId: character.id,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Use varied post structures and maintain professional tone with clear, actionable insights."
  } catch (error) {
    console.warn("Failed to generate style instructions with AI:", error)
    const fallbackStructures = selectedStructures.slice(0, 3).join(", ")
    const fallbackMoods = selectedMoods.slice(0, 2).join(", ")
    return `Style: ${styleGuidelines || "Professional and engaging"}. Structure: Vary between ${fallbackStructures}. Mood: Incorporate ${fallbackMoods} tones. Keep posts clear, actionable, and authentic to your expertise.`
  }
}
```

**Key Features**:
1. **Dynamic Selection**: Each generation picks random 3-5 structures and 2-4 moods
2. **Variety Mechanism**: Randomization prevents same structures every time
3. **LLM Synthesis**: Turns selected options into coherent, personalized guidance
4. **Character-Aware**: Respects character's existing style constraints
5. **Higher Temperature**: 0.7 for creative variety vs 0.3 for memory consolidation

**Post Structures** (197 total):
Examples from the ~197 structures:
- "Direct insight: Lead with your main point, then unpack it."
- "Framework reveal: Present your mental model or process step by step."
- "Story + lesson: Share a real story, extract one key insight."
- "Mini lecture: Teach one concept clearly and compactly."
- "Data-backed insight: Start with a statistic, then analyze its real meaning."
- "Micro trend analysis: Notice something subtle in your niche and extrapolate."
- (Full list in file: lines 94-197)

**Post Moods** (131 total):
Examples from the ~131 moods across categories:
- Reflective: Curious, Reflective, Introspective, Grateful
- Analytical: Pragmatic, Skeptical, Methodical, Empirical
- Provocative: Defiant, Challenging, Blunt, Provocative
- Vulnerable: Honest, Raw, Vulnerable, Confessional
- Strategic: Mentorial, Coaching, Guiding, Long-game minded
- (Full list in file: lines 199-331)

#### LinkedIn Reply Style Implementation

Nearly identical structure, but:
- Uses **reply-specific structures** (174 structures):
  - "Agree and expand: Acknowledge their point, then add your unique perspective."
  - "Respectful challenge: Acknowledge their perspective, then share a different view."
  - "Curious inquiry: Ask a thoughtful question that deepens the conversation."
  - "Personal parallel: Share a similar experience that relates to their point."
  - (Full list: lines 97-174)

- Uses **reply-specific moods** (180 moods):
  - Supportive: Encouraging, Supportive, Appreciative, Warm
  - Curious: Inquisitive, Engaged, Thoughtful, Open-minded
  - Authentic: Honest, Genuine, Transparent, Relatable
  - (Full list: lines 176-356)

---

### 4. Prompt-Template.ts (Final Assembly)

**Purpose**: Assemble all components into the final generation prompt

#### LinkedIn Post Template

```typescript
// Location: linkedin/postGenerationPromptV3/prompt-template.ts
export interface PromptTemplateData {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  userContent?: string
  imageContext?: string
  memoryInstructions: string
  styleAndStructureInstructions: string
  minLength: number
  maxLength: number
}

export function getPromptTemplate(data: PromptTemplateData) {
  const { character } = data
  
  // Process character data
  const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
  const loreText = character.lore?.join(" ") || ""
  const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // Handle topic/adjective modes
  let topicsText: string
  let adjectivesText: string
  let focusInstruction: string

  if (data.useAllTopicsAndAdjectives) {
    topicsText = character.topics?.join(", ") || " "
    adjectivesText = character.adjectives?.join(", ") || ""
    focusInstruction = data.userContent
      ? `Create a post about: "${data.userContent}". Use your expertise and perspective to provide valuable insights on this topic.`
      : "Create a post on any topic that interests you."
  } else {
    topicsText = data.selectedTopic || ""
    adjectivesText = data.selectedAdjective || ""
    focusInstruction = `Create a post about "${data.selectedTopic}" with a ${data.selectedAdjective} tone/perspective.`
  }

  return `You are ${character.name}, creating a LinkedIn post that reflects your professional expertise and unique perspective.

<character>
  <name>${character.name}</name>
  <bio>${bioText}</bio>
  <lore>${loreText}</lore>
  <topics>${topicsText}</topics>
  <adjectives>${adjectivesText}</adjectives>
  <style_guidelines>${styleGuidelines}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${data.memoryInstructions.length > 0 ? `<memories>\n${data.memoryInstructions}\n</memories>` : ""}

${data.styleAndStructureInstructions.length > 0 ? `<style_and_structure>\n${data.styleAndStructureInstructions}\n</style_and_structure>` : ""}

${data.imageContext ? `\n<images>\n${data.imageContext}\n</images>` : ""}

<task>
${focusInstruction} 
</task>

<linkedin_requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should demonstrate professional expertise and provide value
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- Use insights from your bio, lore, and areas of expertise
- LinkedIn posts should be professional yet personable, insightful yet accessible
- Length: ${data.minLength}-${data.maxLength} characters (LinkedIn's optimal range)
- DO NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
- Make the post valuable for professionals in your network
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided

LinkedIn-specific formatting:
- Use line breaks for readability
- Consider using emojis sparingly for visual appeal
- Ask engaging questions to encourage discussion
- Share actionable insights or unique perspectives
- Build authority while remaining approachable

GENERAL STYLE REQUIREMENTS (Use most of these):
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response. Use only commas, periods, or other standard punctuation. If you need to connect ideas, use a period or a semicolon, but never an em dash.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language in any sentence, including: in conclusion, in closing, etc.
• AVOID output warnings or notes, just the output requested.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags.
• AVOID semicolons.
• AVOID markdown.
• AVOID asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving
</linkedin_requirements>

Respond with your post, thought process, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
}
```

**Key Characteristics**:
1. **Structured XML-like sections** for clarity
2. **Conditional inclusions**: Only adds memory/style sections if they exist
3. **Platform-specific requirements**: LinkedIn tone, formatting, length
4. **Comprehensive style rules**: Extensive avoid lists
5. **Metadata tracking**: Asks LLM to report which rules it applied

#### LinkedIn Reply Template

Similar structure but:
- Includes `<linkedin_post>` section with original post context
- Includes `<topic_context>` with topic, reasoning, keywords
- Reply-specific requirements (50-1000 characters)
- Different task instruction focused on adding value to conversation

---

## How It's Used

### Post Generation Flow

```typescript
// In linkedin/post.ts (simplified)
import { buildEnhancedPostGenerationPromptV3 } from "./postGenerationPromptV3"

async function generatePost() {
  // Build the V3 prompt
  const prompt = await buildEnhancedPostGenerationPromptV3({
    character: this.agentData.character,
    selectedTopic: topic,
    selectedAdjective: adjective,
    useAllTopicsAndAdjectives: false,
    agentData: this.agentData,
    userContent: userProvidedContext,
    minLength: 200,
    maxLength: 3000,
    imageContext: imageAnalysisText,
  })

  // Call LLM with the consolidated prompt
  const response = await callLLM(prompt, {
    provider: "anthropic",
    modelSize: "large",
    maxTokens: 4000,
    temperature: 0.8,
    apiKey: ANTHROPIC_KEY,
    zodSchema: postSchema,
  })

  return response
}
```

### Reply Generation Flow

```typescript
// In linkedin/interaction.ts (simplified)
import { buildEnhancedReplyGenerationPromptV3 } from "./replyGenerationPromptV3"

async function generateReply(post, topicContext) {
  // Build the V3 reply prompt
  const prompt = await buildEnhancedReplyGenerationPromptV3({
    character: this.agentData.character,
    originalPost: {
      id: post.id,
      postId: post.postId,
      content: post.content,
      authorId: post.authorId,
      authorName: post.authorName,
      authorTitle: post.authorTitle,
      postedAt: new Date(post.postedAt),
    },
    agentData: this.agentData,
    topicContext: {
      topic: topicContext.topic,
      reasoning: topicContext.reasoning,
      keywords: topicContext.keywords,
    },
    minLength: 50,
    maxLength: 1000,
  })

  // Call LLM
  const response = await callLLM(prompt, {
    provider: "anthropic",
    modelSize: "medium",
    maxTokens: 2000,
    temperature: 0.7,
    apiKey: ANTHROPIC_KEY,
    zodSchema: replySchema,
  })

  return response
}
```

---

## Reddit Current Implementation

### Reddit Post Generation (Inline Approach)

```typescript
// In reddit/post.ts, lines 791-1068
private async generatePostAutomatically(): Promise<RedditPostDecision> {
  // Hardcoded character processing
  const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
  const loreText = character.lore?.join(" ") || ""
  const knowledgeText = character.knowledge?.join(", ") || ""
  // ... more inline processing

  // INLINE PROMPT - no modularity
  const prompt = `
<CRITICAL_RULES>
You are a human, you must never speak like an AI.
Your responses must be between 200-300 characters max.
... [~200 lines of hardcoded rules]
</CRITICAL_RULES>

You are ${character.name}. Here is your complete persona:
${characterContext}

TASK: Create a post for r/${subreddit} that fits this character and subreddit norms.

... [more hardcoded instructions]
`

  // Direct LLM call - no memory consolidation, no style generation
  const response = await callLLM(prompt, { ... })
  return response
}
```

### Reddit Comment Generation (Inline Approach)

```typescript
// In reddit/interaction.ts, lines 485-651
private async analyzeEngagementOpportunity(context): Promise<Decision> {
  // Hardcoded character processing (again)
  const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
  // ... duplicate code

  // INLINE PROMPT - no reuse
  const prompt = `
<CRITICAL_RULES>
You are a human Reddit community member...
... [~150 lines of hardcoded rules]
</CRITICAL_RULES>

You are ${character.name}. Here is your complete persona:
${characterContext}

... [more inline rules]
`

  const response = await callLLM(prompt, { ... })
  return response
}
```

---

## Key Differences: LinkedIn V3 vs Reddit Current

| Aspect | LinkedIn V3 | Reddit Current |
|--------|-------------|----------------|
| **Architecture** | Modular (4 files per type) | Monolithic (inline in action files) |
| **Memory Retrieval** | ✅ 4 parallel queries (recent, rejected, relevant, documents) | ❌ No memory retrieval |
| **Memory Consolidation** | ✅ LLM consolidation to <200 words | ❌ N/A |
| **Style Selection** | ✅ Dynamic randomized selection (197 structures, 131 moods) | ❌ Hardcoded rules |
| **Style Variety** | ✅ Different each time via LLM synthesis | ❌ Same rules every time |
| **Code Reuse** | ✅ Shared modules (memory, style, template) | ❌ Duplicated prompt logic |
| **Character Processing** | ✅ Centralized in template.ts | ❌ Duplicated across files |
| **Platform Requirements** | ✅ Modular, easy to update | ❌ Hardcoded, scattered |
| **Token Efficiency** | ✅ Consolidated memories (~200 words) | ✅ No memories to consolidate |
| **Performance** | ✅ Parallel execution (memory + style) | ✅ Single LLM call (but no preparation) |
| **Maintainability** | ✅ Easy to update individual modules | ❌ Requires editing large files |
| **Testability** | ✅ Each module testable independently | ❌ Difficult to test in isolation |
| **Extensibility** | ✅ Easy to add new memory types or structures | ❌ Requires significant refactoring |

---

## Implementation Plan for Reddit V3

### Directory Structure to Create

```
reddit/
├── postGenerationPromptV3/
│   ├── index.ts
│   ├── memory-instructions.ts
│   ├── style-and-structure.ts
│   └── prompt-template.ts
└── replyGenerationPromptV3/
    ├── index.ts
    ├── memory-instructions.ts
    ├── style-and-structure.ts
    └── prompt-template.ts
```

### Module Adaptations Required

#### 1. index.ts
- Change `FullLinkedinAgent` → `FullRedditAgent`
- Adjust defaults: `minLength: 200 → 100`, `maxLength: 3000 → 300` (Reddit is shorter)
- Keep parallel execution pattern
- Add Reddit-specific params (subreddit context)

#### 2. memory-instructions.ts
**Same core logic**, but:
- Change `action: "post"` → `action: "post"` (same)
- Change `platform: "document"` → `platform: "document"` (same)
- Adjust document knowledge limit: `4 → 2` (Reddit posts are shorter)
- Update consolidation prompt context:
  - "professional insights knowledge" → "casual community insights knowledge"
  - "expert yet conversational tone" → "casual authentic tone"
  - Remove "professional" language

**Reply version**:
- Change `action: "reply"` → `action: "comment"` (Reddit calls them comments)
- Same consolidation logic

#### 3. style-and-structure.ts
**Same LLM approach**, but:
- **Replace post structures** with Reddit-specific structures (~150-200 options):
  - "Quick observation: Share a brief insight or realization."
  - "Personal anecdote: Tell a short story that relates to the subreddit topic."
  - "Community question: Ask something the subreddit would find interesting."
  - "Resource share: Link and briefly explain why it's useful."
  - "TIL format: Share something you learned recently."
  - "Unpopular opinion: Share a contrarian but defensible view."
  - "Shower thought: Share an interesting or funny realization."
  - etc.

- **Replace moods** with Reddit-appropriate tones (~100-120 options):
  - Casual, Relaxed, Conversational, Authentic, Genuine
  - Helpful, Informative, Educational, Supportive
  - Curious, Inquisitive, Open-minded, Thoughtful
  - Sarcastic (but fair), Dry humor, Lighthearted, Playful
  - Skeptical, Critical, Analytical, Pragmatic
  - etc.

- Update style prompt:
  - "LinkedIn content strategist" → "Reddit community manager"
  - "professional tone" → "casual authentic tone"
  - "authority while remaining approachable" → "genuine community member"

**Reply version**:
- **Reddit comment structures** (~120-150 options):
  - "Agree and add context: Support their point with additional info."
  - "Friendly correction: Point out an error gently."
  - "Share experience: Relate with a similar story."
  - "Ask for clarification: Request more details."
  - "Build on idea: Expand their thought in a new direction."
  - "Source check: Ask for or provide sources."
  - etc.

#### 4. prompt-template.ts
**Same structure**, but:
- Change platform requirements section:
  - "LinkedIn post" → "Reddit post for r/{subreddit}"
  - "professional yet personable" → "casual and authentic"
  - "200-3000 characters" → "100-300 characters"
  - Remove "professional expertise" language
  - Add Reddit-specific rules (from current implementation)

**Reddit-specific style requirements** (from current reddit/post.ts):
```
HUMAN WRITING RULES:
- Use contractions naturally (you're, it's, I've, that's, don't)
- Vary sentence lengths - mix short punchy lines with longer ones
- Add occasional one-line sentences for emphasis
- Use "I" sparingly but authentically
- Don't be perfectly polished - slight redundancy or casual asides are fine
- Use parentheses for side thoughts occasionally (like this)
- Mirror the subreddit's natural tone - read like a community member

NEVER DO:
- Em dashes, hyphens in titles, semicolons, asterisks, colons
- First-person narrative starts like "Just streamed," "In my journey from X to Y"
- Phrases like "pro tip," "game-changing," "here's the thing," "let's talk about"
- Ask for opinions directly ("What do you think?" "Agree?" "Anyone else?")
- Corporate/marketing language
- Inviting engagement explicitly
```

---

## Critical Differences: Platform-Specific Prompting

### Tone & Voice

| LinkedIn V3 | Reddit V3 (Target) |
|-------------|-------------------|
| "Professional yet personable" | "Casual and authentic" |
| "Build authority while remaining approachable" | "Sound like a genuine community member" |
| "Demonstrate expertise" | "Share genuine thoughts" |
| "Provide value to professionals" | "Contribute to the conversation" |
| "Actionable insights" | "Helpful or interesting content" |

### Length Constraints

| LinkedIn V3 | Reddit V3 (Target) |
|-------------|-------------------|
| Posts: 200-3000 characters | Posts: 100-300 characters |
| Replies: 50-1000 characters | Comments: 50-200 characters |

### Formatting

| LinkedIn V3 | Reddit V3 (Target) |
|-------------|-------------------|
| Use line breaks for readability | Keep concise, minimal formatting |
| Emojis sparingly for visual appeal | Avoid emojis (per current rules) |
| Bullet points encouraged | Avoid bullet lists (per current rules) |
| Ask engaging questions | Don't explicitly invite engagement |

### Content Focus

| LinkedIn V3 | Reddit V3 (Target) |
|-------------|-------------------|
| Professional insights | Genuine community contribution |
| Authority building | Relatability and authenticity |
| Thought leadership | Conversation participation |
| Industry knowledge | Subreddit-relevant topics |

---

## Implementation Checklist

### Phase 1: Post Generation V3

- [ ] Create `reddit/postGenerationPromptV3/` directory
- [ ] Implement `index.ts` (adapt from LinkedIn, change agent type)
- [ ] Implement `memory-instructions.ts` (same logic, adjust limits)
- [ ] Create Reddit post structures list (~150-200 items)
- [ ] Create Reddit post moods list (~100-120 items)
- [ ] Implement `style-and-structure.ts` (same LLM approach, new lists)
- [ ] Implement `prompt-template.ts` (adapt requirements for Reddit)
- [ ] Update `reddit/post.ts` to use V3 instead of inline prompt
- [ ] Test post generation with V3 system

### Phase 2: Comment Generation V3

- [ ] Create `reddit/replyGenerationPromptV3/` directory
- [ ] Implement `index.ts` (adapt from LinkedIn replies)
- [ ] Implement `memory-instructions.ts` (use `action: "comment"`)
- [ ] Create Reddit comment structures list (~120-150 items)
- [ ] Create Reddit comment moods list (~100-120 items)
- [ ] Implement `style-and-structure.ts` (comment-specific)
- [ ] Implement `prompt-template.ts` (comment-specific requirements)
- [ ] Update `reddit/interaction.ts` to use V3 instead of inline prompt
- [ ] Test comment generation with V3 system

### Phase 3: Cleanup & Testing

- [ ] Remove old inline prompt code from `reddit/post.ts`
- [ ] Remove old inline prompt code from `reddit/interaction.ts`
- [ ] Add comprehensive tests for each V3 module
- [ ] Verify memory consolidation works correctly
- [ ] Verify style randomization produces variety
- [ ] Test with different subreddits and personas
- [ ] Monitor token usage (should be efficient)
- [ ] Compare output quality vs old inline system

---

## Sample Reddit Structures & Moods

### Post Structures (Examples - Need ~150-200 total)

```typescript
const postStructure = [
  // Quick shares
  "Quick observation: Share a brief insight about the topic.",
  "Personal anecdote: Tell a short story that relates to the subreddit topic.",
  "Today I learned: Share something new you discovered.",
  "Shower thought: Share an interesting or funny realization.",
  
  // Questions & discussions
  "Community question: Ask something the subreddit would find interesting.",
  "Seeking advice: Ask for input on a specific situation.",
  "Discussion starter: Pose a thought-provoking question.",
  
  // Resource sharing
  "Resource share: Link and briefly explain why it's useful.",
  "Tool recommendation: Suggest something helpful with context.",
  "Guide snippet: Share a quick how-to or tip.",
  
  // Opinions & perspectives
  "Unpopular opinion: Share a contrarian but defensible view.",
  "Counterpoint: Challenge a common assumption in the community.",
  "Nuanced take: Add complexity to a common discussion.",
  
  // Stories & experiences
  "War story: Share a challenging experience and what you learned.",
  "Success story: Celebrate a win and how you achieved it.",
  "Failure reflection: Share a mistake and the lesson.",
  
  // Analysis & insights
  "Pattern observation: Notice and explain a trend.",
  "Breakdown: Explain how something works.",
  "Comparison: Contrast two approaches or options.",
  
  // Community engagement
  "Meta discussion: Talk about the subreddit itself.",
  "Appreciation post: Thank or acknowledge the community.",
  "Community check-in: See how others are doing with X.",
  
  // ... continue to ~150-200 total
]
```

### Post Moods (Examples - Need ~100-120 total)

```typescript
const postMoods = [
  // Casual & authentic
  "Casual", "Relaxed", "Conversational", "Authentic", "Genuine",
  "Down-to-earth", "Approachable", "Friendly", "Easygoing",
  
  // Helpful & informative
  "Helpful", "Informative", "Educational", "Supportive", "Constructive",
  "Patient", "Explanatory", "Clarifying",
  
  // Curious & engaged
  "Curious", "Inquisitive", "Open-minded", "Thoughtful", "Interested",
  "Wondering", "Exploratory", "Questioning",
  
  // Humorous & light
  "Lighthearted", "Playful", "Sarcastic (but fair)", "Dry humor",
  "Witty", "Tongue-in-cheek", "Self-deprecating",
  
  // Analytical & critical
  "Skeptical", "Critical", "Analytical", "Pragmatic", "Rational",
  "Evidence-based", "Fact-focused", "Systematic",
  
  // Passionate & engaged
  "Passionate", "Enthusiastic", "Excited", "Energetic", "Invested",
  "Dedicated", "Committed",
  
  // Reflective & introspective
  "Reflective", "Contemplative", "Thoughtful", "Meditative",
  "Introspective", "Philosophical",
  
  // Honest & direct
  "Honest", "Direct", "Straightforward", "Blunt (but not rude)",
  "Candid", "Transparent", "No-nonsense",
  
  // Empathetic & understanding
  "Empathetic", "Understanding", "Compassionate", "Kind",
  "Caring", "Supportive", "Encouraging",
  
  // ... continue to ~100-120 total
]
```

### Comment Structures (Examples - Need ~120-150 total)

```typescript
const replyStructures = [
  // Agreement & support
  "Agree and add context: Support their point with additional info.",
  "Agree and share experience: Validate with your own story.",
  "Strong agreement: Express full support with reasoning.",
  
  // Disagreement (respectful)
  "Friendly correction: Point out an error gently.",
  "Respectful disagreement: Share why you see it differently.",
  "Alternative perspective: Offer a different angle to consider.",
  
  // Questions
  "Ask for clarification: Request more details on their point.",
  "Follow-up question: Dig deeper into what they said.",
  "Curious inquiry: Ask about an aspect they didn't cover.",
  
  // Building on ideas
  "Build on idea: Expand their thought in a new direction.",
  "Connect to related topic: Link to something similar.",
  "Practical application: Show how their idea could be used.",
  
  // Helpful additions
  "Share resource: Link to something relevant they might like.",
  "Provide example: Illustrate their point with a specific case.",
  "Add context: Give background that enriches their comment.",
  
  // Humor & personality
  "Humorous addition: Add a lighthearted joke or observation.",
  "Playful tease: Gentle ribbing in good fun.",
  "Self-deprecating story: Share a relevant failure or mistake.",
  
  // ... continue to ~120-150 total
]
```

---

## Conclusion

LinkedIn's V3 implementation represents a significant architectural improvement over inline prompt generation:

1. **Modularity**: Each component has a single responsibility
2. **Efficiency**: Parallel execution and LLM consolidation reduce latency and tokens
3. **Variety**: Dynamic style selection prevents repetitive outputs
4. **Maintainability**: Easy to update individual modules without touching others
5. **Testability**: Each module can be tested independently
6. **Extensibility**: New memory types or structures can be added easily

Reddit can adopt the same architecture with platform-specific adaptations:
- Shorter length constraints (100-300 vs 200-3000)
- Casual authentic tone vs professional expertise
- Reddit-specific structures and moods
- Subreddit-aware context
- Community member voice vs thought leadership

The implementation is straightforward: create the same 4-file structure for posts and comments, adapt the prompts for Reddit's tone, and integrate into existing post.ts and interaction.ts flows.

