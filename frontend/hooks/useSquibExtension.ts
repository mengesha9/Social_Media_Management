import { useState, useEffect, useCallback } from "react"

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

  // Check if extension is installed
  const checkExtension = useCallback(async () => {
    if (!chrome) {
      setIsLoading(false)
      setIsExtensionInstalled(false)
      return
    }
    if (!chrome?.runtime?.sendMessage) {
      setError("Chrome extension API not available")
      setIsLoading(false)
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
  }, [extensionId])

  // Load all accounts
  const loadAccounts = useCallback(() => {
    if (!chrome) {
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
  }, [extensionId])

  // Get cookies for a specific account
  const getCookiesForAccount = useCallback(
    async (username: string): Promise<TwitterCookie[]> => {
      if (!chrome) {
        setError("Chrome extension API not available")
        setIsLoading(false)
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
    [extensionId, isExtensionInstalled],
  )

  // Check if a specific account exists (case-insensitive)
  const hasAccount = useCallback(
    (username: string): boolean => {
      if (!chrome) {
        setError("Chrome extension API not available")
        setIsLoading(false)
        return false
      }
      return accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())
    },
    [accounts],
  )

  // Get the actual account username (with correct casing) from our accounts list
  const getActualUsername = useCallback(
    (username: string): string | null => {
      if (!chrome) {
        setError("Chrome extension API not available")
        setIsLoading(false)
        return null
      }
      const account = accounts.find((acc) => acc.username.toLowerCase() === username.toLowerCase())
      return account ? account.username : null
    },
    [accounts],
  )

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
  }
}
