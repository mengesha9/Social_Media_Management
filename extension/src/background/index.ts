// Define types
interface TwitterAccount {
  username: string
  cookies: any[]
  addedAt: number
}

chrome.runtime.onMessage.addListener((request, _, sendResponse) => {
  if (request.action === "getCookies") {
    ;(async () => {
      try {
        const twitterCookies = await chrome.cookies.getAll({
          domain: ".twitter.com",
        })
        const xCookies = await chrome.cookies.getAll({ domain: ".x.com" })
        const allCookies = [...twitterCookies, ...xCookies]
        sendResponse({ success: true, cookies: allCookies })
      } catch (error: any) {
        sendResponse({ success: false, error: error.message })
      }
    })()
    return true
  }

  if (request.action === "navigateTo") {
    chrome.tabs.create({ url: request.url })
    sendResponse({ success: true })
    return true
  }

  if (request.action === "storeCookies") {
    const { cookies, username } = request

    chrome.storage.local.get(["twitterAccounts"], (result) => {
      const accounts: TwitterAccount[] = result.twitterAccounts || []

      // Check if account already exists
      const existingIndex = accounts.findIndex(
        (acc) => acc.username === username
      )

      const newAccount: TwitterAccount = {
        username,
        cookies,
        addedAt: Date.now(),
      }

      if (existingIndex !== -1) {
        // Update existing account
        accounts[existingIndex] = newAccount
      } else {
        // Add new account
        accounts.push(newAccount)
      }

      chrome.storage.local.set({ twitterAccounts: accounts }, () => {
        sendResponse({ success: true })
      })
    })
    return true
  }

  if (request.action === "getStoredAccounts") {
    chrome.storage.local.get(["twitterAccounts"], (result) => {
      const accounts: TwitterAccount[] = result.twitterAccounts || []
      sendResponse({ success: true, accounts })
    })
    return true
  }

  if (request.action === "deleteAccount") {
    const { username } = request

    chrome.storage.local.get(["twitterAccounts"], (result) => {
      const accounts: TwitterAccount[] = result.twitterAccounts || []
      const filteredAccounts = accounts.filter(
        (acc) => acc.username !== username
      )

      chrome.storage.local.set({ twitterAccounts: filteredAccounts }, () => {
        sendResponse({ success: true })
      })
    })
    return true
  }

  // Legacy support - remove this later
  if (request.action === "getStoredCookies") {
    chrome.storage.local.get(["twitterAccounts"], (result) => {
      const accounts: TwitterAccount[] = result.twitterAccounts || []
      // Return the first account's cookies for backward compatibility
      const cookies = accounts.length > 0 ? accounts[0].cookies : null
      sendResponse({ success: true, cookies })
    })
    return true
  }
})

// Handle messages from external websites (like heysquib.com)
chrome.runtime.onMessageExternal.addListener(
  (request, sender, sendResponse) => {
    // Verify the sender is from an allowed origin
    if (!sender.url) {
      sendResponse({ success: false, error: "Unknown sender" })
      return false
    }

    if (request.action === "ping") {
      // Simple ping to check if extension is installed
      sendResponse({ success: true, installed: true })
      return true
    }

    if (request.action === "getAccounts") {
      // Get all stored accounts
      chrome.storage.local.get(["twitterAccounts"], (result) => {
        const accounts: TwitterAccount[] = result.twitterAccounts || []
        const accountsInfo = accounts.map((acc) => ({
          username: acc.username,
          addedAt: acc.addedAt,
          hasCookies: acc.cookies && acc.cookies.length > 0,
        }))
        sendResponse({
          success: true,
          accounts: accountsInfo,
        })
      })
      return true
    }

    if (request.action === "requestCookies") {
      // Get cookies for a specific account or all accounts
      const { username } = request

      chrome.storage.local.get(["twitterAccounts"], (result) => {
        const accounts: TwitterAccount[] = result.twitterAccounts || []

        if (username) {
          // Get specific account
          const account = accounts.find((acc) => acc.username === username)
          if (account) {
            sendResponse({
              success: true,
              hasCookies: true,
              cookies: account.cookies,
              username: account.username,
            })
          } else {
            sendResponse({
              success: false,
              error: "Account not found",
            })
          }
        } else {
          // Get all accounts
          if (accounts.length > 0) {
            const allAccounts = accounts.map((acc) => ({
              username: acc.username,
              cookies: acc.cookies,
              addedAt: acc.addedAt,
            }))
            sendResponse({
              success: true,
              hasCookies: true,
              accounts: allAccounts,
            })
          } else {
            sendResponse({
              success: true,
              hasCookies: false,
              accounts: [],
            })
          }
        }
      })
      return true
    }

    if (request.action === "clearStoredCookies") {
      // Clear all accounts or specific account
      const { username } = request

      if (username) {
        // Delete specific account
        chrome.storage.local.get(["twitterAccounts"], (result) => {
          const accounts: TwitterAccount[] = result.twitterAccounts || []
          const filteredAccounts = accounts.filter(
            (acc) => acc.username !== username
          )

          chrome.storage.local.set(
            { twitterAccounts: filteredAccounts },
            () => {
              sendResponse({ success: true })
            }
          )
        })
      } else {
        // Clear all accounts
        chrome.storage.local.set({ twitterAccounts: [] }, () => {
          sendResponse({ success: true })
        })
      }
      return true
    }

    // Unknown action
    sendResponse({ success: false, error: "Unknown action" })
    return false
  }
)

export {}
