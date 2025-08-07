# Post Variations Implementation

## Overview
The post variations system allows users to generate and select from multiple AI-generated versions of their social media posts. This provides flexibility in tone, style, and length while maintaining the core message.

## Data Structure

### Database Schema
```typescript
type PostVariation = {
  content: string          // The actual post text
  thought: string          // AI's reasoning for this variation
  style?: string           // Style descriptor (e.g., "casual", "professional")
  objectives?: string[]    // Goals this variation achieves
  lengthType?: "shorter" | "standard" | "longer"
  isOriginal?: boolean     // Marks the original/primary version
}

type ActionData = {
  selectedIndex: number    // Currently selected variation (0 = original)
  variations: PostVariation[]  // Array of all variations
  // ... other fields
}
```

## Key Changes from Previous Implementation

1. **Single Source of Truth**: All variations (including original) stored in one `variations` array
2. **Simplified Indexing**: `selectedIndex` uses 0-based indexing (0 = original, 1-4 = AI variations)  
3. **No More Duplicated Content**: Removed `originalVersion` field to prevent sync issues
4. **Consistent Structure**: All variations use the same `PostVariation` type

## Flow

### 1. Initial Post Creation
When a post is created, it starts with just the original:
```typescript
variations: [{
  content: "Original post text",
  thought: "Original version",
  isOriginal: true
}]
selectedIndex: 0
```

### 2. Generating Variations
When user clicks "Generate Variations":
- Frontend calls `generateVariations` mutation
- Backend generates 4 AI variations
- Updates action with full variations array (original + 4 new)
- Frontend displays dropdown with all 5 options

### 3. Selecting a Variation
- User selects from dropdown (Original, Option 2-5)
- Updates `selectedIndex` in database
- Content display updates immediately

### 4. Editing Content
- Edits update the specific variation at `selectedIndex`
- Original content (index 0) also updates main `content` field for backwards compatibility

### 5. Approval Flow
When approving a post:
- System uses `variations[selectedIndex].content` as the final content
- Ensures the selected variation is what gets posted

## Frontend Components

### Main Component: `FeedItemContentWithVariations`
- Manages variation state and UI
- Handles generation, selection, and editing
- Shows dropdown when variations exist
- "Generate Variations" button when none exist

### Key Features
- **On-Demand Generation**: Variations only generated when requested
- **Persistent Selection**: Selected variation saved to database
- **Real-time Updates**: UI reflects changes immediately
- **Metadata Display**: Shows style, objectives, and character count for each variation

## Backend Implementation

### Variation Generation
- Uses LLM to create 4 variations with different approaches:
  1. Shorter, concise version
  2. Standard variation with different wording
  3. Longer, detailed version
  4. Alternative angle/framing

### Content Resolution
When posting approved content:
```typescript
const selectedIndex = actionData.selectedIndex ?? 0
if (actionData.variations && actionData.variations[selectedIndex]) {
  content = actionData.variations[selectedIndex].content
}
```

## Benefits

1. **Simplicity**: Single array structure is easier to understand and maintain
2. **Reliability**: No more confusion about which content to use
3. **Flexibility**: Users can generate variations only when needed
4. **Consistency**: Same structure across Twitter and LinkedIn
5. **Performance**: On-demand generation saves API calls and tokens

## Migration Notes

For existing data with old structure:
- `originalVersion` content moved to `variations[0]`
- Old `variations` array items become indices 1-4
- `selectedVariationIndex: -1` becomes `selectedIndex: 0`
- `selectedVariationIndex: N` becomes `selectedIndex: N+1`