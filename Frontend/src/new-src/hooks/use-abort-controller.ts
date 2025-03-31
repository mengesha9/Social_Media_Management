'use client'

import { useCallback, useEffect, useRef } from 'react'

/**
 * Custom hook to manage AbortController for data fetching
 * Automatically aborts requests when component unmounts
 */
export function useAbortController() {
  // Create a ref to store the AbortController instance
  const controllerRef = useRef<AbortController | null>(null)
  
  // Create a new AbortController instance
  const createController = useCallback(() => {
    // Abort any existing controller
    if (controllerRef.current) {
      controllerRef.current.abort()
    }
    
    // Create a new controller
    controllerRef.current = new AbortController()
    return controllerRef.current
  }, [])
  
  // Get the current AbortSignal
  const getSignal = useCallback(() => {
    if (!controllerRef.current) {
      createController()
    }
    return controllerRef.current!.signal
  }, [createController])
  
  // Abort the current controller manually
  const abort = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort()
      controllerRef.current = null
    }
  }, [])
  
  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.abort()
        controllerRef.current = null
      }
    }
  }, [])
  
  return {
    createController,
    getSignal,
    abort
  }
} 