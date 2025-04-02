'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

interface FetchingState<T> {
  data: T | null
  isLoading: boolean
  error: string | null
}

/**
 * Hook to manage data fetching state with abort controller integration
 */
export function useFetchingState<T>(initialData: T | null = null) {
  const [state, setState] = useState<FetchingState<T>>({
    data: initialData,
    isLoading: false,
    error: null
  })
  
  // Create a ref to store the AbortController instance
  const controllerRef = useRef<AbortController | null>(null)
  
  const getSignal = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    controllerRef.current = new AbortController();
    return controllerRef.current.signal;
  }, []);
  
  const abort = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);
  
  const startFetching = useCallback(() => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))
  }, [])
  
  const setData = useCallback((data: T) => {
    setState({ data, isLoading: false, error: null })
  }, [])
  
  const setError = useCallback((error: string) => {
    setState(prev => ({ ...prev, error, isLoading: false }))
  }, [])
  
  const reset = useCallback(() => {
    setState({ data: initialData, isLoading: false, error: null })
  }, [initialData])
  
  const cancelFetching = useCallback(() => {
    abort()
    setState(prev => ({ ...prev, isLoading: false, error: 'Request cancelled' }))
  }, [abort])
  
  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
      }
    };
  }, []);
  
  return {
    ...state,
    startFetching,
    setData,
    setError,
    reset,
    cancelFetching,
    getSignal
  }
} 