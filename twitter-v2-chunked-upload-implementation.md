# Twitter v2 API Media Upload Implementation

## Overview
This implementation provides media upload support using Twitter's v2 API with OAuth 2.0 authentication. Both media uploads and tweet creation use v2 endpoints at api.x.com.

## Key Changes

### 1. OAuth 2.0 with media.write Scope
- The `media.write` scope is already included in `REQUIRED_SCOPES` in `packages/twitter-oauth/src/types.ts`
- OAuth 2.0 Bearer token authentication is used for all media uploads

### 2. Media Upload Endpoints
Media uploads use v2 API endpoints at api.x.com:

#### Simple Upload (for images < 5MB)
- Endpoint: `POST https://api.x.com/2/media/upload`
- Uses multipart/form-data with the image file
- Returns media ID in data object: `{data: {id: "...", media_key: "..."}}`

#### Chunked Upload Implementation
Updated `packages/twitter-oauth/src/api-client-v2.ts` to implement the three-step chunked upload process:

##### INIT Phase
- Endpoint: `POST https://api.x.com/2/media/upload`
- Form data with: command=INIT, media_type, total_bytes, media_category
- Returns media ID in data object for subsequent operations

##### APPEND Phase
- Endpoint: `POST https://api.x.com/2/media/upload`
- Form data with: command=APPEND, media_id, segment_index, and media chunk
- Uploads media in 5MB chunks
- Repeats for each chunk until all data is uploaded
- Returns empty response body on success (HTTP 2xx)

##### FINALIZE Phase
- Endpoint: `POST https://api.x.com/2/media/upload`
- Form data with: command=FINALIZE, media_id
- Completes the upload process
- May trigger asynchronous processing for videos

##### STATUS Check (for async processing)
- Endpoint: `GET https://api.x.com/2/media/upload?command=STATUS&media_id={id}`
- Polls for processing completion when needed
- Returns processing info in data object

### 3. Automatic Media Type Detection
The implementation automatically determines when to use chunked upload based on:
- **Videos**: Always use chunked upload (any `video/*` mime type)
- **Large GIFs**: Use chunked upload for GIFs > 5MB
- **Images**: Use simple upload for images < 5MB

### 4. Enhanced Media Category Support
Updated `sigma-engine/src/platforms/twitter/post.ts` to support:
- `tweet_image`: Regular images
- `tweet_gif`: Animated GIFs
- `tweet_video`: Video files (MP4, MOV, MPEG)

## Usage

The implementation is transparent to the rest of the application. When posting with media:

1. The post client detects media type from URL extension
2. Calls `oauthClient.uploadMediaFromUrl()` with appropriate category
3. OAuth client automatically chooses simple or chunked upload
4. Returns Twitter media ID for use in tweet creation

## Error Handling

- Comprehensive error messages for OAuth failures
- Retry logic with exponential backoff for transient failures
- Proper cleanup on upload failures
- Token refresh handling for expired tokens

## Testing Recommendations

1. Test with small images (< 5MB) to verify simple upload
2. Test with large GIFs (> 5MB) to verify chunked upload
3. Test with video files (MP4) to verify video upload and async processing
4. Test with multiple media files (up to 4, Twitter's limit)
5. Verify error handling with invalid media URLs
6. Test token refresh during long uploads

## Important Notes

- Maximum file size: 512MB (enforced by the implementation)
- Maximum media per tweet: 4 (enforced by the implementation)
- Supported formats: JPEG, PNG, GIF, WEBP, MP4, MOV, MPEG
- OAuth 2.0 with `media.write` scope is required
- Both media uploads and tweet creation use v2 API endpoints at api.x.com
- All requests use multipart/form-data format (not JSON)
- Chunked uploads are required for videos and large files
- Response format: `{data: {id: "...", media_key: "...", ...}}`