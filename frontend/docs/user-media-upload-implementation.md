# User Media Upload Implementation

## Overview
This feature allows users to upload images when creating posts, replies, and quotes. Images are stored in Supabase storage and metadata is saved to the database.

## Flow Overview
1. User clicks image button → opens dialog
2. User selects images → preview shown
3. User clicks "Done" → upload process starts
4. Images sent to API → stored in Supabase
5. Success notification → dialog closes

## Files & Functions

### Frontend Components

#### `/features/NEW_analytics/body/timeline/feed/image-upload-button.tsx`
- **Component**: `ImageUploadButton`
- **Props**: 
  - `images`: File array
  - `onImagesChange`: callback for image state updates
  - `onUpload`: async callback triggered on "Done" click
  - `disabled`: boolean
- **Key functions**:
  - `onDrop`: Handles drag & drop, validates file size/type
  - `removeImage`: Removes image from selection
  - `onClick` (Done button): Calls `onUpload` prop, shows "Uploading..." state

#### `/features/NEW_analytics/body/timeline/feed/feed-item-content-with-variations.tsx`
- **Component**: `FeedItemContentWithVariations`
- **State**:
  - `uploadedImages`: File[] - selected files
  - `uploadedImageUrls`: Array of {id, signedUrl} - uploaded file data
- **Functions**:
  - `handleUpload`: Main upload handler that:
    - Calls `uploadUserMediaFiles` with File array
    - Updates `uploadedImageUrls` state on success
    - Shows toast notifications
    - Handles errors

#### `/features/NEW_analytics/body/timeline/feed/feed-item-content.tsx`
- Same implementation as above for different action types (post, quote, reply)

### Upload Logic

#### `/lib/upload-user-media.ts`
- **Function**: `uploadUserMediaFiles(files: File[])`
- Creates FormData with files
- POSTs to `/api/user-media/upload`
- Returns uploaded file data or throws error

### API Route

#### `/app/api/user-media/upload/route.ts`
- **Handler**: `POST`
- **Process**:
  1. Authenticates user via `getUserInfo()`
  2. Parses FormData to get files
  3. Creates Supabase admin client
  4. For each file:
     - Generates unique path: `{userId}/{nanoid}.{extension}`
     - Uploads to "user-media" bucket
     - Saves metadata to `userMediaTable`
     - Creates signed URL (1 hour expiry)
  5. Returns array of uploaded files with signed URLs
- **Size limit**: 10MB (configured in route)

### Database

#### `/packages/db/src/schema/user/user-media-schema.ts`
- **Table**: `userMediaTable`
- **Fields**:
  - `id`: UUID
  - `userId`: References user
  - `name`: Original filename
  - `path`: Storage path
  - `size`: File size in bytes
  - `mimeType`: File MIME type
  - `bucketId`: "user-media"
  - `createdAt`, `updatedAt`: Timestamps

### Storage
- **Bucket**: "user-media" (private)
- **Path format**: `{userId}/{uniqueId}.{extension}`
- **Allowed types**: PNG, JPEG, GIF, WebP
- **Size limit**: 5MB per file (bucket config)

## Error Handling
- File validation in `ImageUploadButton` (size, type, dimensions)
- Upload errors show toast with specific message
- Failed uploads don't break the entire batch
- Console logging throughout for debugging