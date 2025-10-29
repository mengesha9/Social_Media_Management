# Image Attachments Deep Dive - Create a Post Component

**Generated:** 2025-10-22
**Scope:** Complete analysis of image attachment system for "Create a post" feature on Twitter and LinkedIn management pages

---

## Table of Contents

1. [Component Overview](#component-overview)
2. [Database Schema](#database-schema)
3. [Frontend Components](#frontend-components)
4. [Upload Flow](#upload-flow)
5. [Image Analysis & AI Summary](#image-analysis--ai-summary)
6. [Post Generation Integration](#post-generation-integration)
7. [Backend Processing](#backend-processing)
8. [File Structure Reference](#file-structure-reference)

---

## Component Overview

The "Create a post" component is an accordion-style UI that appears on the agent management page (Analytics page) for **Twitter** and **LinkedIn** agents. It allows users to:

1. Provide text instructions for post generation
2. Upload images (up to 2 images, max 5MB each)
3. Choose how images are used (attach, analyze, or both)
4. Generate post variations
5. Access images from the agent's knowledge base

**Location:** [frontend/features/NEW_analytics/body/create/create-one-off-post.tsx](frontend/features/NEW_analytics/body/create/create-one-off-post.tsx:1-706)

**Reddit Note:** Reddit agents do NOT support image uploads in this component (images are stripped before processing).

---

## Database Schema

### Image Uploads Table
**Location:** [packages/db/src/schema/images/images-schema.ts](packages/db/src/schema/images/images-schema.ts:52-72)

```typescript
export const imageUploadsTable = pgTable("image_uploads", {
  id: uuid("id").primaryKey().notNull().defaultRandom()

  // Relationships
  agentId: uuid("agent_id").references(() => agentsTable.id, {
    onDelete: "cascade"
  })

  // File metadata
  name: text("name").notNull()
  path: text("path").notNull()  // Supabase storage path
  size: integer("size").notNull()

  // AI Analysis
  ai_summary: jsonb("ai_summary").$type<ImageSummary>()

  // Usage control
  canUse: boolean("can_use").notNull().default(true)

  // Timestamps
  created_at: timestamp("created_at").notNull().defaultNow()
  updated_at: timestamp("updated_at").notNull().defaultNow()
})
```

### Image Summary Type
**Location:** [packages/db/src/schema/images/images-schema.ts](packages/db/src/schema/images/images-schema.ts:5-50)

The `ImageSummary` type is a comprehensive structured analysis containing:

```typescript
export type ImageSummary = {
  // Core visual elements
  subjects: string[]  // People, objects, animals, buildings, etc.

  setting: {
    location: string  // indoor/outdoor/specific place
    environment: string
    time_of_day: "morning" | "afternoon" | "evening" | "night" | "unknown" | null
    weather: string | null
  }

  // Visual characteristics
  composition: {
    viewpoint: "close-up" | "medium shot" | "wide shot" | "aerial" | "ground level" | "other"
    angle: "straight on" | "from below" | "from above" | "side view" | "diagonal" | "other"
    focal_point: string
  }

  colors: {
    dominant_colors: string[]
    color_mood: "warm" | "cool" | "vibrant" | "muted" | "monochrome" | "mixed"
  }

  lighting: {
    type: "natural" | "artificial" | "mixed"
    quality: "bright" | "dim" | "dramatic" | "soft" | "harsh"
    direction: "front-lit" | "back-lit" | "side-lit" | "top-lit" | "mixed"
  }

  // Emotional and contextual
  mood: string  // happy/serious/peaceful/energetic/melancholic/etc
  activity: string  // What's happening in the image
  relationships: string | null  // Interactions between subjects

  // Technical details
  style: "photograph" | "illustration" | "artwork" | "screenshot" | "digital art" | "other"
  quality: "sharp" | "blurry" | "grainy" | "professional" | "candid" | "filtered"

  // Contextual hints
  cultural_elements: string[] | null
  time_indicators: string[] | null  // Fashion, technology, architecture clues

  // Notable details
  interesting_details: string[] | null
  text_visible: string[] | null  // Readable text in image
  brand_elements: string[] | null  // Logos, brands visible
}
```

### Relations

```typescript
export const imageRelations = relations(imageUploadsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [imageUploadsTable.agentId],
    references: [agentsTable.id],
  }),
}))
```

### Storage Location

**Supabase Bucket:** `agent-create-files`

**Path Structure:** Images are stored with their original filename in the bucket, and the database stores the relative path.

---

## Frontend Components

### Main Component: CreateOneOffPost
**Location:** [frontend/features/NEW_analytics/body/create/create-one-off-post.tsx](frontend/features/NEW_analytics/body/create/create-one-off-post.tsx:91-662)

#### Key Features

**1. Image Upload Constraints**

```typescript
// Line 58-69
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGE_COUNT = 2

const ACCEPTED_IMAGE_TYPES_TWITTER = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
}

const ACCEPTED_IMAGE_TYPES_LINKEDIN = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
}
```

**LinkedIn:** Only PNG and JPEG
**Twitter:** PNG, JPEG, GIF, WebP

**2. Image Validation**

```typescript
// Lines 172-196
const checkImageDimensions = (file: File) => new Promise<File | null>((resolve) => {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  img.onload = () => {
    if (img.width < 400 || img.height < 400) {
      // Reject: too small
      resolve(null)
    } else if (img.width > 8000 || img.height > 8000) {
      // Reject: too large
      resolve(null)
    } else {
      resolve(file)
    }
  }
})
```

**Dimension Requirements:**
- Minimum: 400x400 pixels
- Maximum: 8000x8000 pixels

**3. Media Usage Options**

When images are attached, users can choose:

```typescript
// Lines 510-583
<RadioGroup value={mediaUsage} onValueChange={setMediaUsage}>
  {/* Option 1: Attach to post */}
  <RadioGroupItem value="attach">
    Attach to post - Include with post
  </RadioGroupItem>

  {/* Option 2: Analyze for context */}
  <RadioGroupItem value="analyze">
    Analyze for context - Use as context
  </RadioGroupItem>

  {/* Option 3: Both */}
  <RadioGroupItem value="both">
    Both - Analyze & attach
  </RadioGroupItem>
</RadioGroup>
```

**Media Usage Modes:**
- **`attach`**: Images are attached to the post but NOT analyzed
- **`analyze`**: Images are analyzed for context but NOT attached to final post
- **`both`**: Images are both analyzed AND attached (default)

**4. Dropzone for Image Upload**

```typescript
// Lines 281-286, 436-460
const { getRootProps, getInputProps, isDragActive } = useDropzone({
  onDrop,
  accept: acceptedImageTypes,
  maxSize: MAX_IMAGE_SIZE,
  multiple: true,
})

// UI
<div {...getRootProps()}>
  <input {...getInputProps()} />
  <ImagePlusIcon />
  <p>Add images to your post</p>
  <p>Accepted formats: {formats} (max 5MB)</p>
</div>
```

**5. File Preview Component**

```typescript
// Lines 664-705
const FilePreview = ({ name, filePath, fileSize, onRemove }) => (
  <div className="rounded-lg border">
    <div className="group relative">
      <img src={filePath} alt={name} />
      <a href={filePath} target="_blank">
        <ExternalLinkIcon />
      </a>
    </div>
    <div>
      <p>{fileName}</p>
      <p>{fileSize}</p>
      <Button onClick={onRemove}>
        <XIcon />
      </Button>
    </div>
  </div>
)
```

### Knowledge Base Dialog
**Location:** [frontend/features/NEW_analytics/body/create/get-from-knowledge-dialog.tsx](frontend/features/NEW_analytics/body/create/get-from-knowledge-dialog.tsx:1-149)

```typescript
export default function GetFromKnowledgeDialog({
  selectedImages,  // Already selected image names
  addImage,        // Callback to add image
}) {
  const { agentData } = useAgentAnalytics()

  // Filter out already-selected images
  const availableImages = agentData.images?.filter(
    img => !selectedImages.includes(img.name)
  ) || []

  // Only show images that have been AI analyzed
  {availableImages.map(image => {
    if (!image.ai_summary) {
      return <TooltipContent>Image currently being analyzed</TooltipContent>
    }

    return (
      <div onClick={() => setSelectedImage(image)}>
        <img src={image.signedUrl} />
        {image.ai_summary && <Badge>AI analyzed</Badge>}
      </div>
    )
  })}
}
```

**Key Points:**
- Shows grid of images from agent's knowledge base
- Only clickable if `ai_summary` exists (analyzed)
- Displays "Analyzing..." for images without summary
- Returns `ImageUpload` object with signed URL

---

## Upload Flow

### Step-by-Step Process

#### 1. User Drops/Selects Files
**Component:** `create-one-off-post.tsx:129-270`

```typescript
const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
  // Validate count
  if (images.length + acceptedFiles.length > MAX_IMAGE_COUNT) {
    toast({ title: "Too many images", description: "Maximum 2 images" })
    return
  }

  // Check for duplicates
  const newImages = acceptedFiles.filter(
    file => !images.some(f => f.name === file.name && f.size === file.size)
  )

  // Validate dimensions
  const checkedImages = await Promise.all(
    newImages.map(file => checkImageDimensions(file))
  )

  // Add valid images to form
  form.setValue("images", [...form.getValues("images"), ...validImages])
}
```

#### 2. User Submits Form
**Component:** `create-one-off-post.tsx:272-279`

```typescript
const handleSubmit = () => {
  const text = form.getValues("text").trim()
  if (!text) return

  setIsDialogOpen(true)  // Show confirmation dialog
}
```

#### 3. Upload to Supabase
**Location:** [frontend/features/NEW_analytics/body/create/create-one-off-utils.ts](frontend/features/NEW_analytics/body/create/create-one-off-utils.ts:8-76)

```typescript
export async function uploadImagesToSupabase(
  formValues: File[],
  agentId: string
) {
  // 1. Validate files and get signed upload URLs
  const { data, error } = await validateFiles(
    images.map(file => ({
      name: file.name,
      size: file.size,
      type: file.type,
    })),
    "agent-create-files"  // Supabase bucket name
  )

  // 2. Upload each file to Supabase storage
  for (const toUpload of data) {
    const uploadRes = await fetch(toUpload.signedUrl, {
      method: "PUT",
      body: fileToUpload,
      headers: {
        "Content-Type": fileToUpload.type,
        "x-upsert": "false",
      },
    })

    const { Key } = await uploadRes.json()
    returnData.push({
      path: toUpload.path,
      name: toUpload.name,
      size: fileToUpload.size,
    })
  }

  // 3. Create database rows for images
  const { data: addData } = await addImageRows(returnData, agentId)

  return { data: addData, error: null }
}
```

#### 4. Create Database Rows
**Location:** [frontend/mutations/agent/create/addImageRows.ts](frontend/mutations/agent/create/addImageRows.ts:6-71)

```typescript
export async function addImageRows(
  imageRows: { name: string; path: string; size: number }[],
  agentId: string
) {
  // Verify user owns agent
  const { data: user } = await getUserInfo({ withAgents: true })
  const foundAgent = user.agents.find(agent => agent.id === agentId)

  // Check plan-based upload limits
  const existingImages = await db.query.imageUploadsTable.findMany({
    where: eq(imageUploadsTable.agentId, agentId)
  })

  const userPlan = user.plan
  const imageLimit =
    (userPlan === "pro" || userPlan === "trial") ? 999 :
    (userPlan === "standard") ? 5 :
    2  // free plan

  if (existingImages.length + imageRows.length > imageLimit) {
    return {
      data: null,
      error: `${planName} plan limit: ${imageLimit} images`
    }
  }

  // Insert rows into database
  const insertedRows = await db
    .insert(imageUploadsTable)
    .values(
      imageRows.map(image => ({
        name: image.name,
        path: image.path,
        size: image.size,
        agentId: foundAgent.id,
        // ai_summary: null (will be populated later)
        // canUse: true (default)
      }))
    )
    .returning({
      id: imageUploadsTable.id,
      name: imageUploadsTable.name,
      path: imageUploadsTable.path,
      size: imageUploadsTable.size,
    })

  return { data: insertedRows, error: null }
}
```

**Plan-Based Limits:**
| Plan | Image Limit |
|------|-------------|
| Free | 2 images |
| Standard | 5 images |
| Pro | 999 images (unlimited) |
| Trial | 999 images (Pro benefits) |

#### 5. Start Post Creation Job
**Location:** [frontend/mutations/agent/create/createPost.ts](frontend/mutations/agent/create/createPost.ts:10-109)

```typescript
export async function createPost(
  data: { text: string; images: UploadedFile[] },
  agentId: string,
  generateVariations: boolean = false,
  analyzeImages: boolean = false
) {
  // Validate data
  const validatedData = createOneOffPostSchema.safeParse(data)

  // Get user and agent
  const { data: userData } = await getUserInfo({ withAgents: true })
  const foundAgent = userData.agents.find(agent => agent.id === agentId)

  // For Reddit, strip images
  const isReddit = foundAgent.client === "reddit"

  // Start async job
  startPostCreationJob(
    agentId,
    userData.id,
    validatedData.data.text,
    isReddit ? [] : images.map(image => image.id),
    generateVariations,
    isReddit ? false : analyzeImages
  )

  return { data: true, error: null }
}
```

---

## Image Analysis & AI Summary

### Image Summary Generation Service
**Location:** [express-api/src/character/NEW_generation/posts/generateImageSummary.ts](express-api/src/character/NEW_generation/posts/generateImageSummary.ts:83-234)

#### Process

**1. Get Signed URL from Storage**

```typescript
export default async function generateImageSummary(
  imageRow: InferSelectModel<typeof imageUploadsTable>
): Promise<GenerateImageSummaryResponse> {
  const supabase = createClient()

  // Get signed URL for image (valid for 600 seconds)
  const { data: signedUrl } = await supabase.storage
    .from("agent-create-files")
    .createSignedUrl(imageRow.path, 600)
}
```

**2. Call Vision LLM**

```typescript
// Try OpenAI first
let imageSummary = null
try {
  imageSummary = await callLLM<ImageSummary>(signedUrl.signedUrl, {
    apiKey: OPENAI_CHAR_KEY,
    maxTokens: 2000,
    zodSchema: imageSummarySchema,
    systemPrompt: prompt,  // Detailed analysis prompt
    provider: "openai-vision",
  })
} catch (error) {
  // Fallback to Anthropic Claude
  imageSummary = await callLLM<ImageSummary>(signedUrl.signedUrl, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 2000,
    zodSchema: imageSummarySchema,
    systemPrompt: prompt,
    provider: "anthropic-vision",
  })
}

return { id: imageRow.id, imageSummary: imageSummary, error: null }
```

**3. Update Database with Summary**

The summary is stored in the `ai_summary` JSONB column of `image_uploads` table.

#### Analysis Prompt

**Lines 100-201** contain a comprehensive prompt that instructs the LLM to:

1. **Extract Core Visual Elements**
   - Subjects (people, objects, animals, buildings, landscapes, food, vehicles)
   - Setting (location, environment, time of day, weather)

2. **Analyze Visual Characteristics**
   - Composition (viewpoint, angle, focal point)
   - Colors (dominant colors, color mood)
   - Lighting (type, quality, direction)

3. **Capture Emotional Context**
   - Mood (happy/serious/peaceful/energetic/melancholic)
   - Activity (what's happening)
   - Relationships (interactions between subjects)

4. **Identify Technical Details**
   - Style (photograph/illustration/artwork/screenshot/digital art)
   - Quality (sharp/blurry/grainy/professional/candid/filtered)

5. **Note Contextual Hints**
   - Cultural elements
   - Time indicators (fashion, technology, architecture)
   - Interesting details
   - Visible text
   - Brand elements

### When Is Analysis Triggered?

**API Endpoint:** `POST /delta/generate-image-summary`
**Location:** [agent-api/main.go:113](agent-api/main.go:113)

**Triggered In:**
1. **Manual Post Creation** (if `analyzeImages` is true)
   - User selects "Analyze for context" or "Both" in media usage options
   - [frontend/mutations/agent/create/createPost.ts:80-91](frontend/mutations/agent/create/createPost.ts:80-91)

```typescript
if (uploadedImageIds.length !== 0 && analyzeImages) {
  await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
    method: "POST",
    body: JSON.stringify({
      userId: userId,
      uploadedImages: uploadedImageIds,
    }),
  })
}
```

2. **Manual Trigger** (Knowledge Base)
   - User can manually trigger analysis for existing images
   - [frontend/mutations/agent/create/triggerImageDescription.ts](frontend/mutations/agent/create/triggerImageDescription.ts:14)

---

## Post Generation Integration

### How Images Are Used in Post Generation

#### 1. Context Extraction

When `analyzeImages: true`, the AI summaries are fetched and included in the post generation prompt as context.

**Location:** [sigma-engine/src/platforms/twitter/post.ts:1247-1270](sigma-engine/src/platforms/twitter/post.ts:1247-1270)

```typescript
async manualCreatePost(
  context: string,
  imageIds: string[],
  analyzeImages: boolean
): Promise<Post | null> {
  const metadata = {
    source: "manual",
    userContext: context,
    imageCount: imageIds.length,
    imageIds: imageIds,
    includeImages: imageIds.length > 0,
    analyzeImages: analyzeImages,
  }

  // If analyzing, fetch image summaries and add to context
  if (analyzeImages && imageIds.length > 0) {
    const imageSummaries = await this.fetchImageSummaries(imageIds)
    context += "\n\nImage Context:\n" + imageSummaries.join("\n")
  }

  // Generate post with enhanced context
  const post = await this.generatePost(context, metadata)

  return post
}
```

#### 2. Image Attachment

When `mediaUsage !== "analyze"`, images are attached to the final post.

**Twitter:** [sigma-engine/src/platforms/twitter/client.ts:586-593](sigma-engine/src/platforms/twitter/client.ts:586-593)

```typescript
async tweet(
  text: string,
  imageIds?: string[]
): Promise<Tweet> {
  let mediaIds: string[] = []

  if (imageIds && imageIds.length > 0) {
    mediaIds = await this.uploadImagesFromIds(imageIds)
  }

  const tweet = await this.scraper.sendTweet(text, undefined, mediaIds)
  return tweet
}
```

**Upload Process:**

```typescript
async uploadImagesFromIds(imageIds: string[]): Promise<string[]> {
  const mediaIds: string[] = []

  for (const imageId of imageIds) {
    // 1. Get image from database
    const imageRow = await db.query.imageUploadsTable.findFirst({
      where: eq(imageUploadsTable.id, imageId)
    })

    // 2. Get signed URL from Supabase storage
    const { data: signedUrl } = await supabase.storage
      .from("agent-create-files")
      .createSignedUrl(imageRow.path, 120)

    // 3. Download image
    const imageBuffer = await fetch(signedUrl.signedUrl)
      .then(res => res.arrayBuffer())
      .then(buf => Buffer.from(buf))

    // 4. Upload to Twitter
    const mediaId = await this.scraper.uploadMedia(imageBuffer, imageRow.name)
    mediaIds.push(mediaId)
  }

  return mediaIds
}
```

**LinkedIn:** Similar process but uses LinkedIn's native upload API
**Location:** [sigma-engine/src/platforms/linkedin/post.ts:299-315](sigma-engine/src/platforms/linkedin/post.ts:299-315)

#### 3. Mark Images as Used

After successful post, images are optionally marked to prevent reuse:

```typescript
private async markImagesAsUsed(imageIds: string[]): Promise<void> {
  await db
    .update(imageUploadsTable)
    .set({ canUse: false })
    .where(inArray(imageUploadsTable.id, imageIds))

  logger.info(`Marked ${imageIds.length} images as used`)
}
```

---

## Backend Processing

### API Flow

```
Frontend                 Agent API (Go)          Express API              Sigma Engine
   |                          |                       |                         |
   |-- POST /sigma/         →|                       |                         |
   |   create-post           |                       |                         |
   |   (auth required)       |                       |                         |
   |                         |                       |                         |
   |                         |-- Verify JWT        →|                         |
   |                         |                       |                         |
   |                         |                       |-- If analyzeImages:   →|
   |                         |                       |   POST /delta/          |
   |                         |                       |   generate-image-       |
   |                         |                       |   summary               |
   |                         |                       |                         |
   |                         |                       |   - Fetch image from DB |
   |                         |                       |   - Get signed URL      |
   |                         |                       |   - Call Vision LLM     |
   |                         |                       |   - Update DB with      |
   |                         |                       |     ai_summary          |
   |                         |                       |                         |
   |                         |                       |-- Forward to Sigma:   →|
   |                         |                       |   POST /agents/         |
   |                         |                       |   create-post           |
   |                         |                       |                         |
   |                         |                       |                         |-- Get agent
   |                         |                       |                         |   runtime
   |                         |                       |                         |
   |                         |                       |                         |-- If analyze:
   |                         |                       |                         |   Fetch
   |                         |                       |                         |   summaries
   |                         |                       |                         |
   |                         |                       |                         |-- Generate
   |                         |                       |                         |   post with
   |                         |                       |                         |   context
   |                         |                       |                         |
   |                         |                       |                         |-- If attach:
   |                         |                       |                         |   Download
   |                         |                       |                         |   images
   |                         |                       |                         |
   |                         |                       |                         |-- Upload to
   |                         |                       |                         |   platform
   |                         |                       |                         |
   |                         |                       |                         |-- Publish
   |                         |                       |                         |   post
   |                         |                       |                         |
   |                         |                       |                         |-- Mark
   |                         |                       |                         |   images
   |                         |                       |                         |   as used
```

### Sigma Engine Endpoints
**Location:** [sigma-engine/src/index.ts:157-189](sigma-engine/src/index.ts:157-189)

```typescript
app.post("/agents/create-post", async (req, res) => {
  const {
    agentId,
    text,      // User instructions
    imageIds,  // Array of image UUIDs from database
    generateVariations,
    analyzeImages,
    subreddit, // For Reddit
  } = req.body

  // Validate
  if (!agentId || !text) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  if (!context && !imageIds) {
    return res.status(400).json({
      error: "At least one of context or imageIds is required"
    })
  }

  // Get agent runtime
  const agent = agentManager.getAgent(agentId)
  if (!agent) {
    return res.status(404).json({ error: "Agent not found" })
  }

  // Delegate to agent's createPost method
  await agent.createPost(
    text,
    imageIds,
    generateVariations,
    analyzeImages,
    subreddit
  )

  return res.status(200).json({ success: true })
})
```

### Sigma Runtime Processing
**Location:** [sigma-engine/src/core/SigmaRuntime.ts:76-114](sigma-engine/src/core/SigmaRuntime.ts:76-114)

```typescript
async createPost(
  context: string,
  imageIds: string[],
  generateVariations: boolean,
  analyzeImages: boolean,
  subreddit?: string
): Promise<void> {
  logger.info(
    `Creating post for agent ${this.agentData.id} with:
     - context: ${context}
     - imageIds: ${imageIds}
     - generateVariations: ${generateVariations}
     - analyzeImages: ${analyzeImages}`
  )

  let post: Post | null = null

  const client = this.platformClient

  if (client.platform === "twitter") {
    if (generateVariations) {
      post = await client.manualCreatePostWithVariations(
        context,
        imageIds,
        generateVariations,
        analyzeImages
      )
    } else {
      post = await client.manualCreatePost(context, imageIds, analyzeImages)
    }
  } else if (client.platform === "reddit") {
    post = await client.manualCreatePost(context, imageIds, analyzeImages, subreddit)
  } else {
    // LinkedIn
    await client.manualCreatePost(context, imageIds, analyzeImages)
  }

  logger.info(`Post created successfully`, {
    agentId: this.agentData.id,
    platform: client.platform,
    imageCount: imageIds.length,
  })
}
```

---

## File Structure Reference

### Frontend

```
frontend/
├── features/NEW_analytics/body/create/
│   ├── create-one-off-post.tsx                    # Main component
│   ├── create-one-off-submit-dialog.tsx           # Confirmation dialog
│   ├── create-one-off-utils.ts                    # Upload utilities
│   └── get-from-knowledge-dialog.tsx              # Knowledge base picker
│
├── mutations/agent/create/
│   ├── createPost.ts                              # Start post creation job
│   ├── addImageRows.ts                            # Create DB rows
│   ├── deleteImageWithStorage.ts                  # Delete images
│   └── triggerImageDescription.ts                 # Manual analysis trigger
│
├── schemas/create/
│   └── upload-schema.tsx                          # Zod validation schemas
│
├── app/api/agent/image/
│   └── toggle-can-use/route.ts                    # Toggle image reuse
│
└── constants/
    └── api.ts                                     # API endpoint constants
```

### Backend - Express API

```
express-api/src/
└── character/NEW_generation/posts/
    └── generateImageSummary.ts                    # Vision LLM analysis
```

### Backend - Agent API (Go)

```
agent-api/
├── main.go                                        # Route definitions
│   └── Line 109: /sigma/create-post
│   └── Line 113: /delta/generate-image-summary
│
└── services/
    └── character-service.go                       # Character service handlers
```

### Backend - Sigma Engine

```
sigma-engine/src/
├── index.ts                                       # Main server & routes
│   └── POST /agents/create-post
│
├── core/
│   └── SigmaRuntime.ts                           # Agent runtime orchestration
│
├── platforms/
│   ├── twitter/
│   │   ├── post.ts                               # Twitter post generation
│   │   └── client.ts                             # Twitter API client
│   │       └── uploadImagesFromIds()             # Upload to Twitter
│   │
│   ├── linkedin/
│   │   ├── post.ts                               # LinkedIn post generation
│   │   └── client.ts                             # LinkedIn API client
│   │       └── manualCreatePost()                # Create LinkedIn post
│   │
│   └── reddit/
│       └── client.ts                             # Reddit doesn't support images
│
└── memory/
    └── metadata-utils.ts                          # Post metadata utilities
```

### Database Schema

```
packages/db/src/
├── schema/
│   ├── images/
│   │   └── images-schema.ts                      # Image uploads table
│   │
│   ├── sigma/
│   │   └── sigma-schema.ts                       # Agents table with relations
│   │
│   └── user/
│       └── user-media-schema.ts                  # User media table (separate)
│
└── index.ts                                       # Exports all schemas
```

---

## Summary

### Image Flow Overview

1. **Upload:** User drops images → Validated → Uploaded to Supabase `agent-create-files` bucket
2. **Database:** Rows created in `image_uploads` table with `agentId`, `path`, `name`, `size`
3. **Analysis (Optional):** Vision LLM analyzes image → `ai_summary` JSONB populated
4. **Post Generation:**
   - If "Analyze": Summaries fetched and added to post generation context
   - If "Attach": Images downloaded from storage and uploaded to platform
   - If "Both": Both operations performed
5. **Publishing:** Post published to platform with attached media
6. **Marking:** Images optionally marked as `canUse: false` to prevent reuse

### Key Database Operations

- **Insert:** `addImageRows()` - Creates image records
- **Update:** `generateImageSummary()` - Populates `ai_summary`
- **Update:** `markImagesAsUsed()` - Sets `canUse: false`
- **Delete:** `deleteImageWithStorage()` - Removes image and storage file
- **Query:** `fetchImageSummaries()` - Gets AI summaries for post context

### Storage Architecture

- **Bucket:** `agent-create-files` (Supabase Storage)
- **Path Format:** Original filename
- **Access:** Temporary signed URLs (10 minutes for upload, 2 minutes for download)
- **Limits:** 5MB per image, 2 images per post

### Plan-Based Restrictions

| Plan | Total Image Limit | Images Per Post |
|------|-------------------|-----------------|
| Free | 2 | 2 |
| Standard | 5 | 2 |
| Pro | 999 (unlimited) | 2 |
| Trial | 999 (Pro benefits) | 2 |

### Reddit Considerations

- **No image support** in manual post creation
- Images are stripped before processing: `isReddit ? [] : imageIds`
- Reddit uses text-only posts or link posts

---

**End of Document**
