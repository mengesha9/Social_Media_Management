# Media Upload Feature Architecture

## Overview
The media upload feature allows users to upload, manage, and attach media files (images and videos) to their social media posts. The system uses Supabase Storage for file storage and PostgreSQL (via Drizzle ORM) for metadata management.

## Core Components

### Database Schema
**Table:** `user_media` (packages/db/src/schema/user/user-media-schema.ts:5-17)
- `id`: UUID primary key
- `userId`: References user, cascades on delete
- `name`: Original filename
- `path`: Storage path in format `{userId}/{nanoid}.{ext}`
- `size`: File size in bytes
- `mimeType`: File MIME type
- `bucketId`: Storage bucket (default: "user-media")
- `createdAt`/`updatedAt`: Timestamps

### Storage Layer
- **Provider:** Supabase Storage
- **Bucket:** `user-media`
- **File Naming:** `{userId}/{nanoid}.{extension}`
- **Signed URLs:** Generated with 1-hour expiry for secure access

## API Endpoints

### 1. Upload Media
**POST** `/api/user-media/upload` (frontend/app/api/user-media/upload/route.ts:7-95)
- Accepts FormData with multiple files
- Max file size: 10MB per file
- Validates user authentication
- Uploads to Supabase Storage
- Creates database records
- Returns uploaded files with signed URLs

### 2. Get User Media
**GET** `/api/user-media` (frontend/app/api/user-media/route.ts:7-51)
- Fetches all media for authenticated user
- Orders by creation date (newest first)
- Generates fresh signed URLs for each file
- Returns media metadata with access URLs

### 3. Delete Media
**DELETE** `/api/user-media/[id]` (frontend/app/api/user-media/[id]/route.ts:7-111)
- Verifies user ownership
- Deletes from Supabase Storage
- Removes database record
- Handles orphaned reference cleanup

## Frontend Implementation

### Key Components

#### MediaLibraryPopover (frontend/features/NEW_analytics/body/timeline/feed/media-library-popover.tsx:14-475)
Main UI component for media management:
- Grid view of uploaded media
- Multi-select functionality
- Upload dialog with drag-and-drop
- Delete confirmation flow
- Automatic attachment of newly uploaded files

**Features:**
- Max 4 files per upload
- Supported formats: PNG, JPEG, GIF, WebP, MP4
- Size limit: 10MB per file
- Real-time preview for images and videos

#### Helper Functions

**uploadUserMediaFiles** (frontend/lib/upload-user-media.ts:1-20)
- Wrapper for upload API call
- Handles FormData construction
- Error handling and response parsing

**getUserMedia** (frontend/fetches/user/getUserMedia.ts:8-41)
- Fetches user's media library
- Type-safe with Drizzle schema inference
- Includes signed URL in response type

**deleteUserMedia** (frontend/mutations/user/deleteUserMedia.ts:3-58)
- Batch deletion support
- Orphaned reference cleanup attempt
- Error handling with Sentry integration

## Data Flow

### Upload Flow
1. User selects files via drag-and-drop or file picker
2. Frontend validates file type and size
3. Files sent as FormData to `/api/user-media/upload`
4. API validates user authentication
5. Files uploaded to Supabase Storage bucket
6. Metadata saved to database
7. Signed URLs generated and returned
8. UI automatically attaches new media to post

### Retrieval Flow
1. Component requests media via `getUserMedia()`
2. API fetches records from database
3. Signed URLs generated for each file
4. Media displayed in grid with selection capability

### Deletion Flow
1. User selects media and confirms deletion
2. API verifies ownership
3. File removed from Supabase Storage
4. Database record deleted
5. Orphaned references cleaned up (best effort)

## Security Features
- User authentication required for all operations
- Ownership verification on delete operations
- Signed URLs with time-limited access (1 hour)
- File size and type validation
- Cascading deletes for user data consistency

## Integration Points
- Posts can reference multiple media files via media IDs
- Media library popover integrates with post creation forms
- Supports both Twitter and LinkedIn media requirements
- Video player component for inline playback