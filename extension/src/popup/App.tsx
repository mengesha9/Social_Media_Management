import { useEffect, useState } from "react"
import "./App.css"
import SquibIcon from "./SquibIcon"

const REQUIRED_COOKIES = [
  "guest_id_marketing",
  "guest_id_ads",
  "personalization_id",
  "guest_id",
  "__cf_bm",
  "kdt",
  "twid",
  "ct0",
  "auth_token",
  "att",
  "gt", // Guest token - important for authentication
]

interface TwitterAccount {
  username: string
  cookies: any[]
  addedAt: number
}

function App() {
  const [isOnTwitter, setIsOnTwitter] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [accounts, setAccounts] = useState<TwitterAccount[]>([])
  const [isOnHeysquib, setIsOnHeysquib] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [collectingUsername, setCollectingUsername] = useState("")
  const [currentUsername, setCurrentUsername] = useState<string | null>(null)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (tabs[0]?.url) {
        const url = tabs[0].url
        const isTwitter = url.includes("twitter.com") || url.includes("x.com")
        const isHeysquib =
          url.includes("heysquib.com") || url.includes("localhost:3001")

        setIsOnTwitter(isTwitter)
        setIsOnHeysquib(isHeysquib)

        if (isTwitter) {
          checkIfLoggedIn()
          // Try to extract username from URL or page
          extractUsernameFromPage(tabs[0])
        }

        // Load stored accounts
        const response = await chrome.runtime.sendMessage({
          action: "getStoredAccounts",
        })
        if (response?.accounts) {
          setAccounts(response.accounts)
        }

        setIsLoading(false)
      }
    })
  }, [])

  const extractUsernameFromPage = async (tab: chrome.tabs.Tab) => {
    try {
      // Try to get username from the page
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id! },
        func: () => {
          // Try various methods to get username
          const usernameFromUrl =
            window.location.pathname.match(/^\/([^\/]+)/)?.[1]
          const profileLink = document.querySelector(
            '[data-testid="AppTabBar_Profile_Link"]'
          )
          const profileHref = profileLink?.getAttribute("href")
          const usernameFromProfile = profileHref?.replace("/", "")

          // Check if we're on a profile page
          const profileName = document.querySelector(
            '[data-testid="UserName"]'
          )?.textContent

          return usernameFromProfile || usernameFromUrl || profileName || null
        },
      })

      if (results[0]?.result) {
        setCurrentUsername(results[0].result)
      }
    } catch (error) {
      console.error("Failed to extract username:", error)
    }
  }

  const checkIfLoggedIn = async () => {
    const response = await chrome.runtime.sendMessage({ action: "getCookies" })
    if (response?.success && response.cookies) {
      const cookieNames = response.cookies.map((c: any) => c.name)
      const hasAuthCookies = REQUIRED_COOKIES.some((name) =>
        cookieNames.includes(name)
      )
      setIsLoggedIn(hasAuthCookies)
    }
  }

  const navigateToTwitter = () => {
    chrome.runtime.sendMessage({
      action: "navigateTo",
      url: "https://twitter.com",
    })
    window.close()
  }

  const navigateToTwitterLogin = () => {
    chrome.runtime.sendMessage({
      action: "navigateTo",
      url: "https://twitter.com/login",
    })
    window.close()
  }

  const collectCookies = async () => {
    const username = collectingUsername.trim() || currentUsername || "unknown"

    setIsLoading(true)
    const response = await chrome.runtime.sendMessage({ action: "getCookies" })

    if (response?.success && response.cookies) {
      // Map ALL cookies to match TwitterAuthClient format, not just filtered ones
      const allCookies = response.cookies
        .map((cookie: any) => {
          // Ensure domain has dot prefix for subdomain matching (like TwitterAuthClient does)
          let domain = cookie.domain
          if (domain === "twitter.com") {
            domain = ".twitter.com"
          } else if (domain === "x.com") {
            domain = ".x.com"
          }
          
          return {
            key: cookie.name,
            value: cookie.value,
            domain: domain,
            path: cookie.path || "/",
            secure: cookie.secure,
            httpOnly: cookie.httpOnly,
            sameSite: cookie.sameSite,
          }
        })

      await chrome.runtime.sendMessage({
        action: "storeCookies",
        cookies: allCookies,
        username: username,
      })

      // Refresh accounts list
      const accountsResponse = await chrome.runtime.sendMessage({
        action: "getStoredAccounts",
      })
      if (accountsResponse?.accounts) {
        setAccounts(accountsResponse.accounts)
      }

      setCollectingUsername("")
    }
    setIsLoading(false)
  }

  const deleteAccount = async (username: string) => {
    if (confirm(`Delete account @${username}?`)) {
      await chrome.runtime.sendMessage({
        action: "deleteAccount",
        username,
      })

      // Refresh accounts list
      const response = await chrome.runtime.sendMessage({
        action: "getStoredAccounts",
      })
      if (response?.accounts) {
        setAccounts(response.accounts)
      }
    }
  }

  if (isLoading) {
    return (
      <div className="app">
        <div className="loading">Loading...</div>
      </div>
    )
  }

  // Render dynamic content based on current site
  const renderDynamicContent = () => {
    if (isOnHeysquib) {
      return (
        <div className="instructions-container">
          {accounts.length > 0 ? (
            <>
              <div className="accounts-ready">
                <p className="success-message">
                  ✓{" "}
                  {accounts.length === 1
                    ? "Account ready"
                    : `${accounts.length} accounts ready`}
                </p>
              </div>

              <div className="instructions">
                <h3>To add these accounts:</h3>
                <ol>
                  <li>Navigate to Settings → Platforms</li>
                  <li>Click "Add Twitter/X Account"</li>
                  <li>Select "Add from Chrome Extension"</li>
                  <li>Choose the account you want to add</li>
                </ol>
              </div>
            </>
          ) : (
            <>
              <p className="warning-message">⚠️ No Twitter accounts stored</p>
              <div className="instructions">
                <h3>Please collect Twitter cookies first:</h3>
                <ol>
                  <li>Go to Twitter/X and log in</li>
                  <li>Open this extension on Twitter</li>
                  <li>Click "Collect Cookies"</li>
                  <li>Return here to add account</li>
                </ol>
              </div>
              <button onClick={navigateToTwitter} className="primary-btn">
                Go to Twitter
              </button>
            </>
          )}
        </div>
      )
    }

    if (!isOnTwitter) {
      return (
        <div className="message-container">
          <h2>Navigate to Twitter</h2>
          <p>You must navigate to Twitter to collect cookies</p>
          <button onClick={navigateToTwitter} className="primary-btn">
            Go to Twitter
          </button>
        </div>
      )
    }

    if (!isLoggedIn) {
      return (
        <div className="message-container">
          <h2>Login Required</h2>
          <p>Please login to Twitter to collect your cookies</p>
          <button onClick={navigateToTwitterLogin} className="primary-btn">
            Go to Login
          </button>
        </div>
      )
    }

    return (
      <div className="action-container">
        <h2>Collect Twitter Cookies</h2>

        <div className="username-input">
          <label>Username (detected: @{currentUsername || "unknown"})</label>
          <input
            type="text"
            value={collectingUsername}
            onChange={(e) => setCollectingUsername(e.target.value)}
            placeholder={currentUsername || "Enter username"}
            className="username-field"
          />
        </div>

        <button onClick={collectCookies} className="collect-btn">
          Collect Cookies
        </button>
      </div>
    )
  }

  // Main render - header + dynamic content + persistent accounts list
  return (
    <div className="app">
      <header className="app-header">
        <a
          href="https://heysquib.com"
          target="_blank"
          rel="noopener noreferrer"
          className="header-link"
        >
          <SquibIcon />
          <span className="header-text">Persona by Squib Extension</span>
        </a>
      </header>

      <div className="app-content">
        {renderDynamicContent()}

        {/* Always show accounts list at bottom if accounts exist */}
        {accounts.length > 0 && (
          <div className="stored-accounts">
            <h3>Stored Accounts ({accounts.length}):</h3>
            {accounts.map((account) => (
              <div key={account.username} className="account-item">
                <span className="account-username">@{account.username}</span>
                <span className="account-date">
                  {new Date(account.addedAt).toLocaleDateString()}
                </span>
                <button
                  onClick={() => deleteAccount(account.username)}
                  className="delete-btn"
                  title="Delete account"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
