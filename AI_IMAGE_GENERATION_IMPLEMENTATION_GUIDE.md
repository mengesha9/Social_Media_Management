# AI Image Generation Feature - Simple Implementation Guide

**Date:** 2025-10-22
**Feature:** AI-powered image generation for social media posts
**Target:** Create Post Component (Twitter & LinkedIn)

---

## Overview

Add AI image generation to the post creation flow. Two simple capabilities:

1. **Generate New Image** - Create an image from a text prompt
2. **Modify Existing Image** - Apply AI edits to an uploaded image

**Key Principle:** Keep it simple - AI images flow through the exact same pipeline as manual uploads. No special backend handling needed.

---

## Architecture Flow

```
Frontend (Next.js)
    ↓
    POST /image/generate { prompt, agentId }
    ↓
Agent-API (Go) :8080
    ├─ Validates JWT
    ├─ Extracts user from token
    ↓
    Proxies to Express-API
    ↓
Express-API (Node) :8081
    ├─ Validates ownership
    ├─ Calls image generation service (Replicate/DALL-E)
    ├─ Uploads result to Supabase Storage
    ├─ Creates record in image_uploads table
    ↓
    Returns imageId
    ↓
Frontend
    └─ Adds imageId to form.images[]
    └─ Continues normal post creation flow
```

**That's it.** Once the image is generated and stored, it's treated identically to a manual upload.

---

## Database Schema

### Update Existing Schema

**File:** `packages/db/src/schema/images/images-schema.ts`

Add the TypeScript type definition and schema field:

```typescript
// Add after ImageSummary type (around line 50)
export type GenerationMetadata = {
  type: "ai_generated"
  provider: "replicate" | "openai" | "dall-e"
  model: string // e.g., "flux-1-pro", "dall-e-3"
  userPrompt: string
  generatedAt: string // ISO timestamp
  sourceImageId?: string | null // For img2img modifications
}

export const imageUploadsTable = pgTable("image_uploads", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id").references(() => agentsTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  path: text("path").notNull(),
  size: integer("size").notNull(),
  ai_summary: jsonb("ai_summary").$type<ImageSummary>(),
  generation_metadata: jsonb("generation_metadata").$type<GenerationMetadata>(), // ← ADD THIS LINE
  canUse: boolean("can_use").notNull().default(true),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at").notNull().defaultNow(),
})
```

### Applying Database Changes

```bash
# Option 1: Quick update
pnpm db-update

# Option 2: Manual steps
cd packages/db
npx drizzle-kit generate
pnpm build
cd ../../
supabase migration up

# If migration fails:
supabase db reset
supabase migration up
```

---

## Backend Implementation

### 1. Go Agent-API (Proxy Layer)

**File:** `agent-api/api/image-handler.go`

```go
package api

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"

	"agent-api/middleware"
)

type ImageHandler struct {
	expressUrl    string
	expressSecret string
}

func NewImageHandler(expressUrl, expressSecret string) *ImageHandler {
	return &ImageHandler{
		expressUrl:    expressUrl,
		expressSecret: expressSecret,
	}
}

type GenerateImageRequest struct {
	AgentID      string  `json:"agentId"`
	Prompt       string  `json:"prompt"`
	SourceImageID *string `json:"sourceImageId,omitempty"` // For modifications
}

type GenerateImageResponse struct {
	Success  bool   `json:"success"`
	ImageID  string `json:"imageId,omitempty"`
	ImageURL string `json:"imageUrl,omitempty"`
	Error    string `json:"error,omitempty"`
}

func (h *ImageHandler) GenerateImage(w http.ResponseWriter, r *http.Request) {
	// Get authenticated user from context
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	var req GenerateImageRequest
	if err := json.Unmarshal(body, &req); err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	// Validate required fields
	if req.AgentID == "" || req.Prompt == "" {
		http.Error(w, "Missing agentId or prompt", http.StatusBadRequest)
		return
	}

	// Build request to Express API
	requestBody := map[string]interface{}{
		"userId":  user.ID,
		"agentId": req.AgentID,
		"prompt":  req.Prompt,
	}

	if req.SourceImageID != nil {
		requestBody["sourceImageId"] = *req.SourceImageID
	}

	jsonBody, _ := json.Marshal(requestBody)

	// Forward to Express API
	expressReq, err := http.NewRequest(
		"POST",
		h.expressUrl+"/images/generate",
		bytes.NewBuffer(jsonBody),
	)
	if err != nil {
		http.Error(w, "Failed to create request", http.StatusInternalServerError)
		return
	}

	expressReq.Header.Set("Content-Type", "application/json")
	expressReq.Header.Set("X-Express-Secret", h.expressSecret)

	// Execute request
	client := &http.Client{}
	resp, err := client.Do(expressReq)
	if err != nil {
		http.Error(w, "Failed to call Express API", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Read response
	respBody, _ := io.ReadAll(resp.Body)

	// Forward response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)
}
```

**File:** `agent-api/main.go` (add registration)

```go
// In main() function, after other handlers:

imageHandler := api.NewImageHandler(expressApiUrl, expressSecret)
userAuth.HandleFunc("/images/generate", imageHandler.GenerateImage).Methods("POST")
```

---

### 2. Express API (Business Logic)

**File:** `express-api/src/images/images-router.ts`

```typescript
import { Router } from "express"
import generateImage from "./generateImage"
import logger from "@squib/logger"

const router = Router()

router.post("/generate", generateImage)

export default router
```

**File:** `express-api/src/images/generateImage.ts`

```typescript
import { Request, Response } from "express"
import { db, agentsTable, imageUploadsTable, eq, GenerationMetadata } from "@squib/db"
import { generateImageWithReplicate } from "./services/replicateService"
import { uploadToSupabase } from "./services/supabaseUpload"
import logger from "@squib/logger"

export default async function generateImage(req: Request, res: Response) {
  const { userId, agentId, prompt, sourceImageId } = req.body as {
    userId: string
    agentId: string
    prompt: string
    sourceImageId?: string
  }

  // Validate input
  if (!userId || !agentId || !prompt) {
    return res.status(400).json({
      success: false,
      error: "Missing required fields: userId, agentId, or prompt",
    })
  }

  try {
    // Verify agent ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent || agent.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized: Agent not found or not owned by user",
      })
    }

    // Generate image using Replicate
    const imageUrl = await generateImageWithReplicate({
      prompt,
      sourceImageId, // Optional - for img2img
    })

    // Upload to Supabase Storage
    const { path, name, size } = await uploadToSupabase({
      imageUrl,
      agentId,
      prefix: "ai-generated",
    })

    // Create database record
    const [imageRecord] = await db
      .insert(imageUploadsTable)
      .values({
        agentId,
        name,
        path,
        size,
        canUse: true,
        generation_metadata: {
          type: "ai_generated",
          provider: "replicate",
          model: "flux-1-pro",
          userPrompt: prompt,
          generatedAt: new Date().toISOString(),
          sourceImageId: sourceImageId || null,
        } as GenerationMetadata,
      })
      .returning()

    // Get signed URL for frontend
    const { createClient } = await import("@supabase/supabase-js")
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: signedUrlData } = await supabase.storage
      .from("agent-create-files")
      .createSignedUrl(path, 3600)

    return res.status(200).json({
      success: true,
      imageId: imageRecord.id,
      imageUrl: signedUrlData?.signedUrl,
      name,
      size,
    })
  } catch (error) {
    logger.error("Error generating image:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to generate image",
    })
  }
}
```

**File:** `express-api/src/images/services/replicateService.ts`

```typescript
import Replicate from "replicate"
import logger from "@squib/logger"

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN!,
})

export async function generateImageWithReplicate({
  prompt,
  sourceImageId,
}: {
  prompt: string
  sourceImageId?: string
}): Promise<string> {
  try {
    let output

    if (sourceImageId) {
      // Image-to-image (modify existing)
      // First fetch the source image from database
      const { db, imageUploadsTable, eq } = await import("@squib/db")
      const sourceImage = await db.query.imageUploadsTable.findFirst({
        where: eq(imageUploadsTable.id, sourceImageId),
      })

      if (!sourceImage) {
        throw new Error("Source image not found")
      }

      // Get signed URL for source image
      const { createClient } = await import("@supabase/supabase-js")
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )

      const { data: signedUrlData } = await supabase.storage
        .from("agent-create-files")
        .createSignedUrl(sourceImage.path, 600)

      // Use Flux img2img
      output = await replicate.run("black-forest-labs/flux-1.1-pro", {
        input: {
          prompt: prompt,
          image: signedUrlData!.signedUrl,
          prompt_strength: 0.8,
          output_format: "png",
          output_quality: 90,
        },
      })
    } else {
      // Text-to-image (generate new)
      output = await replicate.run("black-forest-labs/flux-1.1-pro", {
        input: {
          prompt: prompt,
          aspect_ratio: "1:1",
          output_format: "png",
          output_quality: 90,
        },
      })
    }

    // Replicate returns array of URLs
    const imageUrl = Array.isArray(output) ? output[0] : output
    return imageUrl as string
  } catch (error) {
    logger.error("Replicate generation failed:", error)
    throw new Error("Image generation failed")
  }
}
```

**File:** `express-api/src/images/services/supabaseUpload.ts`

```typescript
import { createClient } from "@supabase/supabase-js"
import fetch from "node-fetch"
import logger from "@squib/logger"

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function uploadToSupabase({
  imageUrl,
  agentId,
  prefix = "ai-generated",
}: {
  imageUrl: string
  agentId: string
  prefix?: string
}): Promise<{ path: string; name: string; size: number }> {
  try {
    // Download image from Replicate
    const response = await fetch(imageUrl)
    const buffer = await response.arrayBuffer()
    const uint8Array = new Uint8Array(buffer)

    // Generate unique filename
    const timestamp = Date.now()
    const name = `${prefix}-${timestamp}.png`
    const path = `${agentId}/${name}`

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from("agent-create-files")
      .upload(path, uint8Array, {
        contentType: "image/png",
        upsert: false,
      })

    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`)
    }

    return {
      path,
      name,
      size: uint8Array.length,
    }
  } catch (error) {
    logger.error("Upload to Supabase failed:", error)
    throw error
  }
}
```

**File:** `express-api/src/index.ts` (register router)

```typescript
// Add import
import imagesRouter from "./images/images-router"

// Register router (after other routers)
app.use("/images", imagesRouter)
```

---

## Frontend Implementation

### 1. Add API Constant

**File:** `frontend/constants/api.ts`

```typescript
// Add after other constants
export const GENERATE_AI_IMAGE_URL = `${GO_API_URL}/images/generate`
```

### 2. Create Server Action

**File:** `frontend/mutations/agent/create/generateAIImage.ts`

```typescript
"use server"

import { GENERATE_AI_IMAGE_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

export async function generateAIImage({
  agentId,
  prompt,
  sourceImageId,
}: {
  agentId: string
  prompt: string
  sourceImageId?: string
}) {
  const response = await fetchWithAuthServer(GENERATE_AI_IMAGE_URL, {
    method: "POST",
    body: JSON.stringify({
      agentId,
      prompt,
      sourceImageId,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    return {
      data: null,
      error: error.error || "Failed to generate image",
    }
  }

  const data = await response.json()
  return {
    data,
    error: null,
  }
}
```

---

### 3. Update Create Post Component

**File:** `frontend/features/NEW_analytics/body/create/get-from-knowledge-dialog.tsx`

Add AI generation section below existing image picker:

```typescript
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Sparkles, Wand2 } from "lucide-react"
import { generateAIImage } from "@/mutations/agent/create/generateAIImage"
import { toast } from "sonner"

// Add to component state
const [aiPrompt, setAiPrompt] = useState("")
const [isGenerating, setIsGenerating] = useState(false)
const [showAISection, setShowAISection] = useState(false)

// Add handler function
const handleGenerateImage = async () => {
  if (!aiPrompt.trim()) {
    toast.error("Please enter a prompt")
    return
  }

  setIsGenerating(true)
  try {
    const { data, error } = await generateAIImage({
      agentId: agent.id,
      prompt: aiPrompt,
    })

    if (error || !data) {
      toast.error(error || "Failed to generate image")
      return
    }

    // Add to form images
    const newImage = {
      id: data.imageId,
      name: data.name,
      path: `${agent.id}/${data.name}`,
      size: data.size,
      signedUrl: data.imageUrl,
      ai_summary: null, // Will be analyzed later
    }

    // Assuming form has images array
    form.setValue("images", [...form.getValues("images"), newImage])

    toast.success("Image generated successfully!")
    setAiPrompt("")
    setShowAISection(false)
  } catch (error) {
    toast.error("Failed to generate image")
  } finally {
    setIsGenerating(false)
  }
}

// Add to JSX (below existing image grid)
return (
  <div className="space-y-4">
    {/* Existing image grid */}
    <div className="grid grid-cols-2 gap-4">
      {/* ... existing image selection code ... */}
    </div>

    {/* AI Image Generation Section */}
    <div className="border-t pt-4">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowAISection(!showAISection)}
        className="w-full"
      >
        <Sparkles className="mr-2 h-4 w-4" />
        {showAISection ? "Hide" : "Generate AI Image"}
      </Button>

      {showAISection && (
        <div className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="ai-prompt">
              Describe the image you want to create
            </Label>
            <Input
              id="ai-prompt"
              placeholder="e.g., Professional workspace with laptop and coffee"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              disabled={isGenerating}
            />
          </div>

          <Button
            onClick={handleGenerateImage}
            disabled={isGenerating || !aiPrompt.trim()}
            className="w-full"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Wand2 className="mr-2 h-4 w-4" />
                Generate Image
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  </div>
)
```

---

### 3. Optional: Image Modification

If you want to add "modify existing image" functionality, add this to the component:

```typescript
const handleModifyImage = async (imageId: string) => {
  const modifyPrompt = prompt("How should we modify this image?")
  if (!modifyPrompt) return

  setIsGenerating(true)
  try {
    const { data, error } = await generateAIImage({
      agentId: agent.id,
      prompt: modifyPrompt,
      sourceImageId: imageId, // This triggers img2img
    })

    if (error || !data) {
      toast.error(error || "Failed to modify image")
      return
    }

    // Replace the original image
    const newImage = {
      id: data.imageId,
      name: data.name,
      path: `${agent.id}/${data.name}`,
      size: data.size,
      signedUrl: data.imageUrl,
      ai_summary: null,
    }

    const updatedImages = form.getValues("images").map((img) =>
      img.id === imageId ? newImage : img
    )

    form.setValue("images", updatedImages)
    toast.success("Image modified successfully!")
  } catch (error) {
    toast.error("Failed to modify image")
  } finally {
    setIsGenerating(false)
  }
}

// Add button to each image in grid
<Button
  variant="ghost"
  size="sm"
  onClick={() => handleModifyImage(image.id)}
>
  <Wand2 className="h-4 w-4" />
</Button>
```

---

## Integration with Post Creation Flow

Once an AI image is generated and added to `form.images[]`, it flows through the **exact same pipeline** as manual uploads:

### 1. Frontend → createPost Mutation

```typescript
// frontend/mutations/agent/create/createPost.ts
const imageIds = images.map(img => img.id)
// ["manual-img-1", "ai-generated-img-1", "manual-img-2"]

await startPostCreationJob(
  agentId,
  userId,
  text,
  imageIds, // ← AI + manual images mixed together
  generateVariations,
  analyzeImages,
)
```

### 2. Express API → Sigma Engine

```typescript
// express-api processes imageIds array
const res = await fetchWithAuthServer(CREATE_POST_URL, {
  method: "POST",
  body: JSON.stringify({
    agentId,
    text,
    imageIds, // ← Still just an array of IDs
    generateVariations,
    analyzeImages,
  }),
})
```

### 3. Sigma Engine → Actions Table

```typescript
// sigma-engine/src/platforms/twitter/post.ts
const action = {
  data: {
    content: postContent,
    imageData: imageData, // ← Images from both sources
    variations: [
      { content: post, style: "original", isOriginal: true },
      ...variations.map(v => ({ content: v.post, style: v.style })),
    ],
  }
}
```

**Key Points:**
- All variations share the same `imageData` array
- AI-generated images are indistinguishable from manual uploads
- No backend changes needed - it just works™

---

## Environment Variables

### Express API

Add to `express-api/.env`:

```bash
# Add Replicate token
REPLICATE_API_TOKEN=r8_xxx...

# Already exists:
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...
# SUPABASE_URL=https://xxx.supabase.co
# SUPABASE_SERVICE_ROLE_KEY=xxx
```

**Note:** OpenAI and Supabase keys already exist in your `.env` file.

---

## Dependencies

### Express API

```bash
cd express-api
npm install replicate
```

Alternatively, if you prefer DALL-E (OpenAI key already exists):

```typescript
// express-api/src/images/services/openaiService.ts
import OpenAI from "openai"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function generateImageWithOpenAI({
  prompt,
}: {
  prompt: string
}): Promise<string> {
  const response = await openai.images.generate({
    model: "dall-e-3",
    prompt: prompt,
    n: 1,
    size: "1024x1024",
    quality: "standard",
  })

  return response.data[0].url!
}
```

**Note:** DALL-E doesn't support img2img (modify existing). Replicate recommended for both features.

### Agent API

No new dependencies - uses standard library.

---

## Testing

### Manual Testing Checklist

1. **Generate New Image**
   - [ ] Click "Generate AI Image" button
   - [ ] Enter prompt: "Professional workspace with laptop"
   - [ ] Click Generate
   - [ ] Image appears in form after ~10 seconds
   - [ ] Can submit post with generated image

2. **Modify Existing Image**
   - [ ] Upload manual image
   - [ ] Click modify button
   - [ ] Enter prompt: "Add warm lighting"
   - [ ] Original image replaced with modified version

3. **Integration with Post Flow**
   - [ ] Generate AI image
   - [ ] Add manual image
   - [ ] Enable "Generate Variations"
   - [ ] Submit post
   - [ ] All 5 variations show both images

4. **Error Handling**
   - [ ] Empty prompt shows validation error
   - [ ] Network failure shows error toast
   - [ ] Invalid agentId returns 403

---

## Implementation Timeline

### Phase 1: Backend (1 day)
- Add Go handler and service
- Add Express router and generation logic
- Add Replicate service
- Add Supabase upload service
- Test with curl/Postman

### Phase 2: Frontend (1 day)
- Add API client function
- Update create post component
- Add UI for generation
- Test end-to-end flow

### Phase 3: Polish (0.5 days)
- Error handling improvements
- Loading states
- Toast notifications
- Image modification feature (optional)

**Total: 2-3 days**

---

## Cost Estimation

### Replicate Pricing (Flux 1.1 Pro)

- **Text-to-Image:** ~$0.04 per image
- **Image-to-Image:** ~$0.04 per image
- **Average generation time:** 8-12 seconds

### Monthly Cost Examples

| Users | Images/User/Month | Cost/Month |
|-------|-------------------|------------|
| 100   | 10                | $40        |
| 500   | 10                | $200       |
| 1000  | 20                | $800       |

**Note:** No artificial limits enforced in code - cost naturally limits usage.

---

## Summary

This is a **minimal, production-ready implementation** that:

✅ Uses existing database schema (no new tables)
✅ Integrates seamlessly with post creation flow
✅ Follows established Go → Express → Sigma architecture
✅ Reuses Supabase storage and upload patterns
✅ No artificial limits - cost is natural limiter
✅ Works with variations system automatically
✅ Can be implemented in 2-3 days

**The key insight:** AI-generated images are just regular images. Once generated and stored, they flow through your existing pipeline with zero special handling.
