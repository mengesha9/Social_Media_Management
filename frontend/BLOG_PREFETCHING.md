# Blog Prefetching Implementation

A simple, efficient route prefetching system for the blog that improves navigation speed.

## Overview

The system uses a straightforward approach:

1. **Initial Load**: Load first 20 blog posts on `/blog` page
2. **Immediate Prefetching**: Prefetch routes for first 3 posts immediately
3. **Scroll Prefetching**: As posts come into view (200px margin), prefetch their routes
4. **Hover Prefetching**: When hovering over a post, prefetch the route

## How It Works

### 1. Page Load Flow

- User visits `/blog` → `getBlogPosts(20)` fetches first 20 posts
- Immediately prefetch routes for first 3 posts using Next.js `router.prefetch()`

### 2. Scrolling Flow

- Intersection Observer watches posts 200px before they enter viewport
- Prefetches route using Next.js `router.prefetch()`
- Prevents duplicate prefetching with simple Set tracking

### 3. Hover Flow

- Mouse enter triggers route prefetching
- Provides fast navigation when user clicks

## Files Modified

- `hooks/use-blog-prefetch.ts` - Simple route prefetching hook
- `app/(landing)/blog/blog-filter-view.tsx` - Uses the prefetching hook
- `app/(landing)/blog/page.tsx` - Reduced initial limit to 20 posts

## Implementation Details

### Simple Hook Design

```typescript
const { prefetchImmediate, setupIntersectionObserver, prefetchOnHover } =
  useBlogPrefetch()
```

### Key Features

- **Route Prefetching**: Uses Next.js built-in `router.prefetch()`
- **Duplicate Prevention**: Simple Set tracking for prefetched routes
- **Memory Management**: Automatic cleanup of observers
- **Client-Safe**: No server-only imports, works in client components

### Performance Benefits

- **First 3 posts**: Fast navigation (routes prefetched immediately)
- **Visible posts**: Fast navigation (routes prefetched when scrolling into view)
- **Hovered posts**: Very fast navigation (route prefetched on hover)

## Simple & Clean

- No complex caching systems
- No server-only imports in client code
- Easy to understand and maintain
- Minimal memory footprint
- No additional API routes needed
- Pure route prefetching for maximum compatibility
