import { useCallback, useEffect, useState } from "react"

interface TwitterCookie {
  key: string
  path: string
  value: string
  domain: string
  secure: boolean
  httpOnly: boolean
  sameSite: string
}

interface TwitterAccount {
  username: string
  cookies: TwitterCookie[]
  addedAt: number
}

interface AccountInfo {
  username: string
  addedAt: number
  hasCookies: boolean
}

interface ExtensionResponse {
  success: boolean
  error?: string
  installed?: boolean
  accounts?: AccountInfo[] | TwitterAccount[]
  cookies?: TwitterCookie[]
  username?: string
  hasCookies?: boolean
}

export const useSquibExtension = (extensionId?: string) => {
  const [isExtensionInstalled, setIsExtensionInstalled] = useState<boolean>(false)
  const [accounts, setAccounts] = useState<AccountInfo[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isChromeBrowser] = useState(
    () => typeof chrome !== "undefined" && chrome?.runtime?.sendMessage,
  )
  const [isTabActive, setIsTabActive] = useState<boolean>(true)

  // Check if extension is installed
  const checkExtension = useCallback(async () => {
    if (!isChromeBrowser) {
      setIsLoading(false)
      setIsExtensionInstalled(false)
      return
    }

    try {
      chrome.runtime.sendMessage(extensionId, { action: "ping" }, (response: ExtensionResponse) => {
        if (chrome.runtime.lastError) {
          setIsExtensionInstalled(false)
          setError("Extension not installed or not accessible")
          setIsLoading(false)
        } else if (response?.success) {
          setIsExtensionInstalled(true)
          setError(null)
          // Load accounts
          loadAccounts()
        }
      })
    } catch (err) {
      setError("Failed to communicate with extension")
      setIsExtensionInstalled(false)
      setIsLoading(false)
    }
  }, [extensionId, isChromeBrowser])

  // Load all accounts
  const loadAccounts = useCallback(() => {
    if (!isChromeBrowser) {
      setError("Chrome extension API not available")
      setIsLoading(false)
      return
    }

    chrome.runtime.sendMessage(
      extensionId,
      { action: "getAccounts" },
      (response: ExtensionResponse) => {
        if (chrome.runtime.lastError) {
          setError("Failed to load accounts")
          setAccounts([])
        } else if (response?.success) {
          setAccounts((response.accounts as AccountInfo[]) || [])
        }
        setIsLoading(false)
      },
    )
  }, [extensionId, isChromeBrowser])

  // Get cookies for a specific account
  const getCookiesForAccount = useCallback(
    async (username: string): Promise<TwitterCookie[]> => {
      if (!isChromeBrowser) {
        setError("Chrome extension API not available")
        return []
      }

      return new Promise((resolve, reject) => {
        if (!isExtensionInstalled) {
          reject(new Error("Extension not installed"))
          return
        }

        chrome.runtime.sendMessage(
          extensionId,
          {
            action: "requestCookies",
            username,
          },
          (response: ExtensionResponse) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message))
            } else if (response?.success && response.cookies) {
              resolve(response.cookies)
            } else {
              reject(new Error(response?.error || "Failed to get cookies"))
            }
          },
        )
      })
    },
    [extensionId, isExtensionInstalled, isChromeBrowser],
  )

  // Check if a specific account exists (case-insensitive)
  const hasAccount = useCallback(
    (username: string): boolean => {
      if (!isChromeBrowser) {
        return false
      }
      return accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())
    },
    [accounts, isChromeBrowser],
  )

  // Get the actual account username (with correct casing) from our accounts list
  const getActualUsername = useCallback(
    (username: string): string | null => {
      if (!isChromeBrowser) {
        return null
      }
      const account = accounts.find((acc) => acc.username.toLowerCase() === username.toLowerCase())
      return account ? account.username : null
    },
    [accounts, isChromeBrowser],
  )

  // Track tab focus/blur events
  useEffect(() => {
    const handleFocus = () => {
      setIsTabActive(true)
      // Recheck extension when tab becomes active
      checkExtension()
    }

    const handleBlur = () => {
      setIsTabActive(false)
    }

    window.addEventListener("focus", handleFocus)
    window.addEventListener("blur", handleBlur)

    // Also track visibility change
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsTabActive(false)
      } else {
        setIsTabActive(true)
        // Recheck extension when tab becomes visible
        checkExtension()
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      window.removeEventListener("focus", handleFocus)
      window.removeEventListener("blur", handleBlur)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [checkExtension])

  useEffect(() => {
    checkExtension()
  }, [checkExtension])

  return {
    isExtensionInstalled,
    accounts,
    hasAccount,
    getActualUsername,
    isLoading,
    error,
    getCookiesForAccount,
    refreshStatus: checkExtension,
    isChromeBrowser,
    isTabActive,
  }
}
