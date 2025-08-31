export type PlatformType = "twitter" | "linkedin" | "reddit"

export interface LocalStorageKeys {
  research: string
  feedback: string
  config: string
}

/**
 * Generate platform-specific local storage keys (legacy)
 */
export function getLocalStorageKeys(platform: PlatformType): LocalStorageKeys {
  return {
    research: `research-form-data-${platform}`,
    feedback: `feedback-form-data-${platform}`,
    config: `config-form-data-${platform}`,
  }
}

/**
 * Generate agent-specific local storage keys
 */
export function getAgentLocalStorageKeys(agentId: string): LocalStorageKeys {
  return {
    research: `research-form-data-agent-${agentId}`,
    feedback: `feedback-form-data-agent-${agentId}`,
    config: `config-form-data-agent-${agentId}`,
  }
}

/**
 * Get research data from local storage for a specific agent
 */
export function getAgentResearchData(agentId: string): any | null {
  const keys = getAgentLocalStorageKeys(agentId)
  try {
    const data = localStorage.getItem(keys.research)
    return data ? JSON.parse(data) : null
  } catch (error) {
    return null
  }
}

/**
 * Save research data to local storage for a specific agent
 */
export function setAgentResearchData(agentId: string, data: any): void {
  const keys = getAgentLocalStorageKeys(agentId)
  try {
    localStorage.setItem(keys.research, JSON.stringify(data))
  } catch (error) {
  }
}

/**
 * Clear research data from local storage for a specific agent
 */
export function clearAgentResearchData(agentId: string): void {
  const keys = getAgentLocalStorageKeys(agentId)
  try {
    localStorage.removeItem(keys.research)
  } catch (error) {
  }
}
// Legacy platform-specific functions (keeping for backward compatibility)

/**
 * Get research data from local storage for a specific platform
 */
export function getResearchData(platform: PlatformType): any | null {
  const keys = getLocalStorageKeys(platform)
  try {
    const data = localStorage.getItem(keys.research)
    return data ? JSON.parse(data) : null
  } catch (error) {
    return null
  }
}

/**
 * Save research data to local storage for a specific platform
 */
export function setResearchData(platform: PlatformType, data: any): void {
  const keys = getLocalStorageKeys(platform)
  try {
    localStorage.setItem(keys.research, JSON.stringify(data))
  } catch (error) {
  }
}

/**
 * Clear research data from local storage for a specific platform
 */
export function clearResearchData(platform: PlatformType): void {
  const keys = getLocalStorageKeys(platform)
  try {
    localStorage.removeItem(keys.research)
  } catch (error) {
  }
}

/**
 * Clear feedback data from local storage for a specific platform
 */
export function clearFeedbackData(platform: PlatformType): void {
  const keys = getLocalStorageKeys(platform)
  try {
    localStorage.removeItem(keys.feedback)
  } catch (error) {
  }
}

/**
 * Clear config data from local storage for a specific platform
 */
export function clearConfigData(platform: PlatformType): void {
  const keys = getLocalStorageKeys(platform)
  try {
    localStorage.removeItem(keys.config)
  } catch (error) {
  }
}

/**
 * Clear all onboarding data for a specific platform
 */
export function clearAllPlatformData(platform: PlatformType): void {
  clearResearchData(platform)
  clearFeedbackData(platform)
  clearConfigData(platform)
}

/**
 * Clear all onboarding data for all platforms
 */
export function clearAllOnboardingData(): void {
  clearAllPlatformData("twitter")
  clearAllPlatformData("linkedin")
}
