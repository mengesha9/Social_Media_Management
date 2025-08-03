# Twitter Media Posting Implementation Guide

## Overview

This guide outlines the implementation plan for integrating Twitter media posting with the existing user-media upload functionality. The system already has UI and database components in place, but needs the sigma-engine integration to actually post images to Twitter.

## Current State Analysis

### What Already Exists:

1. **Frontend UI** (✅ Complete)
   - Image upload button in feed items
   - File selection/preview dialog
   - Upload progress indicators
   - Integration points passing `imageIds` to actions

2. **Database Schema** (✅ Complete)
   - `user_media` table storing user uploaded files
   - `UserMediaReference` type in action types with id, url, mimeType, path
   - Actions already support `imageData` and `videoData` fields

3. **Storage** (✅ Complete)
   - Supabase "user-media" bucket configured
   - File upload API endpoint at `/api/user-media/upload`
   - Signed URL generation working

4. **Twitter OAuth Client** (⚠️ Partial)
   - Basic `uploadMedia` and `uploadMediaFromUrl` methods exist
   - `createTweet` method accepts `mediaIds` parameter
   - Missing actual implementation to fetch and upload from user-media

5. **Sigma Engine Post Client** (⚠️ Partial)
   - Already handles `imageData` in post generation
   - Creates signed URLs for images
   - Missing actual Twitter upload integration

### What Needs Implementation:

## Implementation Checklist

### Phase 1: Twitter OAuth Client Media Upload Enhancement

- [ ] Update `TwitterOAuthClient.uploadMediaFromUrl()` to handle signed URLs properly
- [ ] Implement chunked upload for large media files (videos/GIFs)
- [ ] Add proper error handling for media upload failures (if the upload fails, return the error with detailed information based on the error)
- [ ] Implement retry logic for failed uploads (retry 1 time for a total of 2 attempts)
- [ ] Add media category support (tweet_image, tweet_video, tweet_gif)

### Phase 2: User Media to Twitter Media Bridge (SKIP - WE DONT NEED THIS)

- [ ] Create new method in TwitterOAuthClient: `uploadMediaFromUserMedia(userMediaIds: string[])`
  - [ ] Query user_media table for file metadata
  - [ ] Generate fresh signed URLs from Supabase
  - [ ] Download media files to buffer
  - [ ] Upload to Twitter using appropriate method
  - [ ] Return array of Twitter media IDs
- [ ] Handle multiple images (up to 4 for Twitter)
- [ ] Validate media types and sizes against Twitter requirements

### Phase 3: Update Twitter Post Client

- [ ] Modify `sendPostToTwitter()` method:
  - [ ] Check if content includes imageData
  - [ ] Extract user media IDs from imageData
  - [ ] Call uploadMediaFromUserMedia to get Twitter media IDs
  - [ ] Pass media IDs to createTweet
- [ ] Add error handling for partial media upload failures
- [ ] Update metrics to track posts with media

### Phase 4: Database and Type Updates

- [ ] Consider adding `twitter_media_id` field to track uploaded media
- [ ] Add upload status tracking for debugging
- [ ] Update action data to store Twitter media IDs after upload

### Phase 5: Testing and Validation

- [ ] Test single image upload and posting
- [ ] Test multiple images (up to 4)
- [ ] Test different image formats (JPEG, PNG, GIF, WebP)
- [ ] Test error scenarios (network failures, invalid images)
- [ ] Verify signed URL expiration handling
- [ ] Test with approval workflow (pending actions)

## Technical Implementation Details

### 1. Media Upload Flow

```typescript
// In TwitterOAuthClient
async uploadMediaFromUserMedia(userMediaIds: string[]): Promise<string[]> {
  const mediaIds: string[] = []

  for (const userMediaId of userMediaIds) {
    // 1. Fetch media metadata from database
    const userMedia = await db.query.userMediaTable.findFirst({
      where: eq(userMediaTable.id, userMediaId)
    })

    // 2. Generate signed URL
    const signedUrl = await supabase.storage
      .from('user-media')
      .createSignedUrl(userMedia.path, 3600)

    // 3. Download media to buffer
    const response = await fetch(signedUrl)
    const buffer = Buffer.from(await response.arrayBuffer())

    // 4. Upload to Twitter
    const twitterMediaId = await this.uploadMedia(buffer, userMedia.mimeType)
    mediaIds.push(twitterMediaId)
  }

  return mediaIds
}
```

### 2. Integration in Post Client

```typescript
// In TwitterPostClient.sendPostToTwitter()
private async sendPostToTwitter(content: TwitterPostContent): Promise<TwitterSuccessData> {
  let mediaIds: string[] = []

  // Handle image uploads if content includes images
  if (content.type === "image" && content.url && content.url.length > 0) {
    // Extract user media IDs from imageData
    const userMediaIds = this.imageData?.map(img => img.imageId) || []

    if (userMediaIds.length > 0) {
      // Upload to Twitter and get media IDs
      mediaIds = await this.oauthClient.uploadMediaFromUserMedia(userMediaIds)
    }
  }

  // Create tweet with media IDs
  const response = await this.oauthClient.createTweet(content.text, mediaIds)
  // ... rest of implementation
}
```

## Twitter API Requirements Summary

### Image Specifications

- **Formats**: JPG, PNG, GIF, WebP
- **Size Limits**:
  - Images: ≤ 5MB
  - Animated GIFs: ≤ 15MB
- **Max per Tweet**: 4 photos OR 1 animated GIF OR 1 video

### Video Specifications (Future)

- **Codecs**: H264 High Profile, AAC LC audio
- **Resolution**: Up to 1280x720 (720p) or 1920x1080 (1080p for subscribed)
- **Frame Rate**: ≤ 60 FPS
- **Duration**: 0.5 - 140 seconds
- **Size**: ≤ 512MB

### Upload Process

1. Use multipart POST to `/1.1/media/upload.json`
2. Send raw binary or base64 encoded data
3. Set appropriate Content-Type
4. Use returned `media_id_string` for JavaScript
5. For large files, use chunked upload with `media_category`

## Error Handling Considerations

1. Validate file size/type before upload attempt
2. Handle network timeouts gracefully
3. Implement exponential backoff for retries
4. Provide clear error messages to users
5. Fall back to text-only post if media fails
6. Track failed uploads for debugging

## Security Considerations

1. Validate user owns the media before uploading
2. Ensure signed URLs have appropriate expiration
3. Don't expose internal paths or IDs in errors
4. Rate limit media uploads per user
5. Scan for malicious content if needed

## Next Steps

1. Start with Phase 1 - enhance OAuth client media methods
2. Test with simple image uploads first
3. Gradually add support for multiple images
4. Consider video/GIF support as separate feature
5. Add monitoring and analytics for media posts
