// Next.js 15 Streaming Configuration
// Based on 2025 best practices for optimal performance

export const streamingConfig = {
  // Enable partial prerendering for faster initial loads
  experimental_ppr: true,
  
  // Stagger component loading for better UX
  staggerDelay: 50,
  
  // Keep skeletons lightweight for instant display
  skeletonAnimationDuration: '1.5s',
  
  // Prioritize critical content (LCP optimization)
  priorityComponents: [
    'header',
    'navigation',
    'primary-content'
  ]
}

// Helper to create staggered Suspense boundaries
export function createStaggeredSuspense(
  components: Array<{ 
    component: React.ComponentType, 
    fallback: React.ReactNode,
    priority?: number 
  }>
) {
  return components
    .sort((a, b) => (b.priority || 0) - (a.priority || 0))
    .map((item, index) => ({
      ...item,
      delay: index * streamingConfig.staggerDelay
    }))
}