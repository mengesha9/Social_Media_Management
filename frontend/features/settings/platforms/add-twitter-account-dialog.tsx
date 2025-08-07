import { PasswordInput } from "@/components/custom/password-input"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { updateTwitterCredentials } from "@/mutations/credentials/updateTwitterCredentials"
import { configLoginSchema } from "@/schemas/onboarding/config-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { credentialsTable, InferSelectModel } from "@squib/db"
import { InfoIcon, LockIcon, ChromeIcon, ShieldCheckIcon } from "lucide-react"
import React, { useState } from "react"
import { useForm } from "react-hook-form"
import z from "zod"
import { useSquibExtension } from "@/hooks/useSquibExtension"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Separator } from "@/components/ui/separator"
import * as Sentry from "@sentry/nextjs"
import { TwitterAccountSwitchModal } from "./twitter-account-switch-modal"

interface TwitterAccountDialogProps {
  updateCredentials: React.Dispatch<
    React.SetStateAction<InferSelectModel<typeof credentialsTable>[]>
  >
  isOpen: boolean
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>
  existingCredentials: InferSelectModel<typeof credentialsTable>[]
}

// Replace with your actual extension ID
const EXTENSION_ID = process.env.NEXT_PUBLIC_CHROME_EXTENSION_ID

export default function AddTwitterAccountDialog({
  updateCredentials,
  existingCredentials,
  isOpen,
  setIsOpen,
}: TwitterAccountDialogProps) {
  const form = useForm<z.infer<typeof configLoginSchema>>({
    resolver: zodResolver(configLoginSchema),
    defaultValues: {
      username: "",
      password: "",
      email: "",
    },
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isImportingCookies, setIsImportingCookies] = useState(false)
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false)
  const [showAccountSwitchModal, setShowAccountSwitchModal] = useState(false)

  const {
    isExtensionInstalled,
    accounts,
    hasAccount,
    getActualUsername,
    isLoading: isCheckingExtension,
    error: extensionError,
    getCookiesForAccount,
    isChromeBrowser,
    isTabActive,
  } = useSquibExtension(EXTENSION_ID)

  const handleConnectOAuth = async () => {
    // Check if user already has ANY Twitter credentials (OAuth or regular)
    const hasExistingTwitterCredentials = existingCredentials.some(cred => {
      return cred.data.client === 'twitter'
    })

    // If they have existing Twitter credentials, show the account switch modal
    if (hasExistingTwitterCredentials) {
      setShowAccountSwitchModal(true)
      return
    }

    // Otherwise proceed with OAuth flow and close the main dialog
    setIsOpen(false)
    await proceedWithOAuth()
  }

  const proceedWithOAuth = async () => {
    setIsConnectingOAuth(true)
    setError(null)

    try {
      // Call the OAuth initiation endpoint
      const response = await fetch('/api/auth/twitter/oauth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error('Failed to initiate OAuth flow')
      }

      const { authUrl } = await response.json()
      
      // Redirect to Twitter OAuth
      window.location.href = authUrl
    } catch (err) {
      console.error('OAuth initiation error:', err)
      setError(err instanceof Error ? err.message : 'Failed to start OAuth flow')
      setIsConnectingOAuth(false)
    }
  }

  const handleImportCookies = async () => {
    setIsImportingCookies(true)
    setError(null)

    try {
      // Get form values first
      const values = form.getValues()
      if (!values.username || !values.email || !values.password) {
        setError("Please fill in username, email and password fields before importing cookies.")
        return
      }

      // Check if this username exists in the extension
      if (!hasAccount(values.username)) {
        setError(
          `No cookies found for @${values.username}. Please collect cookies for this account using the Squib Extension first.`,
        )
        return
      }

      // Check for existing credentials in our system
      const foundExistingCredentials = existingCredentials.find(
        (cred) =>
          cred.data.client === "twitter" &&
          cred.data.username.toLowerCase() === values.username.toLowerCase(),
      )

      if (foundExistingCredentials) {
        setError(
          "You already have added a X account with this username. Please remove the existing account first.",
        )
        return
      }

      // Get the actual username (with correct casing) from the extension
      const actualUsername = getActualUsername(values.username)
      if (!actualUsername) {
        setError("Could not find the account in the extension.")
        return
      }

      // Get cookies for the specific account using the actual username
      const cookies = await getCookiesForAccount(actualUsername)
      if (!cookies || cookies.length === 0) {
        setError("Failed to retrieve cookies for this account.")
        return
      }

      // Save credentials with cookies
      const credentialsWithCookies = {
        ...values,
        cookieData: cookies,
      }

      const { data, error } = await updateTwitterCredentials(credentialsWithCookies)
      if (error || !data) {
        Sentry.captureException(new Error("Failed to add Twitter account with cookies"), {
          extra: {
            error,
            username: actualUsername,
            cookieCount: cookies.length,
            cookieDomains: [...new Set(cookies.map(c => c.domain))]
          }
        })
        console.error("[AddTwitterAccountDialog] Failed to add Twitter account with cookies", {
          error,
          username: actualUsername,
          cookieCount: cookies.length,
          cookieDomains: [...new Set(cookies.map(c => c.domain))],
          timestamp: new Date().toISOString()
        })
        // Handle specific cookie errors
        if (error === "INVALID_COOKIES") {
          Sentry.captureException(new Error("Invalid cookies detected"), {
            extra: {
              username: actualUsername,
              cookieCount: cookies.length,
              sampleCookie: cookies[0] ? {
                key: cookies[0].key,
                domain: cookies[0].domain,  
                path: cookies[0].path,
                secure: cookies[0].secure,
                httpOnly: cookies[0].httpOnly,
                sameSite: cookies[0].sameSite
              } : null
            }
          })
          console.error("[AddTwitterAccountDialog] Invalid cookies detected", {
            username: actualUsername,
            cookieCount: cookies.length,
            sampleCookie: cookies[0] ? {
              key: cookies[0].key,
              domain: cookies[0].domain,
              path: cookies[0].path,
              secure: cookies[0].secure,
              httpOnly: cookies[0].httpOnly,
              sameSite: cookies[0].sameSite
            } : null
          })
          setError(
            "The cookies are invalid or have expired. Please collect new cookies from the extension.",
          )
        } else if (error === "COOKIE_VALIDATION_FAILED") {
          Sentry.captureException(new Error("Cookie validation failed"), {
            extra: {
              username: actualUsername,
              cookieCount: cookies.length,
              hasAuthToken: cookies.some((c) => c.key === "auth_token"),
              hasCt0: cookies.some(c => c.key === "ct0")
            }
          })
          console.error("[AddTwitterAccountDialog] Cookie validation failed", {
            username: actualUsername,
            cookieCount: cookies.length,
            hasAuthToken: cookies.some((c) => c.key === "auth_token"),
            hasCt0: cookies.some(c => c.key === "ct0")
          })
          setError("Failed to validate the cookies. Please try again or collect new cookies.")
        } else {
          console.error("[AddTwitterAccountDialog] Unknown error saving account", {
            error,
            errorType: typeof error,
            username: actualUsername
          })
          Sentry.captureException(new Error("Failed to save Twitter account with cookies"), {
            extra: {
              error,
              errorType: typeof error,
              username: actualUsername,
              cookieCount: cookies.length,
              hasAuthToken: cookies.some((c) => c.key === "auth_token"),
              hasCt0: cookies.some(c => c.key === "ct0")
            }
          })
          setError("Failed to save Twitter account with cookies")
        }
      } else {
        toast({
          title: "Success",
          description: "Twitter account added with cookies",
        })
        setIsOpen(false)
        form.reset()
        updateCredentials((prev) => [...prev, data])
      }
    } catch (err) {
      Sentry.captureException(new Error("Failed to import cookies - catch all block"), {
        extra: {
          error: err,
          errorMessage: err instanceof Error ? err.message : String(err),
          errorStack: err instanceof Error ? err.stack : undefined,
          username: form.getValues().username,
          timestamp: new Date().toISOString()
        }
      })
      console.error("[AddTwitterAccountDialog] Failed to import cookies - catch block", {
        error: err,
        errorMessage: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined,
        username: form.getValues().username,
        timestamp: new Date().toISOString()
      })
      setError(err instanceof Error ? err.message : "Failed to import cookies")
    } finally {
      setIsImportingCookies(false)
    }
  }

  const handleSubmit = async (values: z.infer<typeof configLoginSchema>) => {
    setIsLoading(true)
    setError(null)

    const foundExistingCredentials = existingCredentials.find(
      (cred) =>
        cred.data.client === "twitter" &&
        cred.data.username.toLowerCase() === values.username.toLowerCase(),
    )

    if (foundExistingCredentials) {
      setError("You already have added a X account with this username")
      setIsLoading(false)
      return
    }

    const { data, error } = await updateTwitterCredentials(values)
    if (error || !data) {
      console.error("[AddTwitterAccountDialog] Failed to add Twitter account", {
        error,
        username: values.username,
        hasEmail: !!values.email,
        timestamp: new Date().toISOString()
      })
      switch (error) {
        case "ACCOUNT_BLOCKED":
          setError("This account is blocked. Please try again later.")
          break
        case "WRONG_PASSWORD":
          setError("These credentials seem to be incorrect. Please try again.")
          break
        case "PASSKEY_VERIFICATION_ON":
          setError(
            "Your account has passkey verification enabled. Persona by Squib does not support this.",
          )
          break
        case "ACCOUNT_NOT_FOUND":
          setError("This account does not exist. Please try again.")
          break
        case "INVALID_COOKIES":
          setError("The cookies are invalid or have expired.")
          break
        case "COOKIE_VALIDATION_FAILED":
          setError("Failed to validate the cookies.")
          break
        default:
          toast({
            title: "Error",
            description: "Failed to add Twitter account",
            variant: "destructive",
          })
      }
    } else {
      toast({
        title: "Success",
        description: "Twitter account added",
      })
      setIsOpen(false)
      form.reset(values)
      updateCredentials((prev) => [...prev, data])
    }
    setIsLoading(false)
  }

  // Check if user already has ANY Twitter credentials (OAuth or regular)
  const hasExistingTwitterCredentials = existingCredentials.some(cred => {
    return cred.data.client === 'twitter'
  })

  return (
    <>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Add Twitter account</AlertDialogTitle>
          <AlertDialogDescription></AlertDialogDescription>
        </AlertDialogHeader>
        
        {/* OAuth 2.0 Section */}
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="bg-muted text-muted-foreground rounded-md p-2">
              <ShieldCheckIcon className="size-5" />
            </div>
            <div>
              <h4 className="font-medium text-foreground">Official Twitter API (Recommended)</h4>
              <p className="text-sm text-foreground-secondary">
                Connect using Twitter's official OAuth 2.0 API for improved reliability and security.
              </p>
            </div>
          </div>
          <Button
            onClick={handleConnectOAuth}
            disabled={isConnectingOAuth || isLoading || isImportingCookies}
            loading={isConnectingOAuth}
            variant="primary"
            className="w-full"
          >
            <TwitterIcon className="size-4 mr-2" />
            Connect with Twitter OAuth
          </Button>
        </div>

        {/* Only show manual credential form and extension sections if user has existing Twitter credentials */}
        {hasExistingTwitterCredentials && (
          <>
            <div className="flex items-center gap-3 px-4">
              <Separator className="flex-1" />
              <span className="text-muted-foreground text-sm">OR</span>
              <Separator className="flex-1" />
            </div>

            <div className="flex flex-col items-center justify-center gap-4 p-4">
              <div className="bg-muted/50 text-muted-foreground rounded-md border p-3">
                <LockIcon className="size-8" />
              </div>
              <div className="space-y-2 text-center">
                <h4 className="text-lg font-medium text-foreground">Security. Always.</h4>
                <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
                  Your credentials are encrypted using industry-standard AES-256 encryption before being
                  stored. We never store your password in plain text, and all data transmission occurs
                  over secure HTTPS connections.
                </p>
              </div>
            </div>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="bg-background-elevated flex flex-col gap-2 rounded-lg border px-4 py-3"
                id="add-twitter-account-form"
              >
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input className="bg-background-secondary" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input className="bg-background-secondary" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <PasswordInput className="bg-background-secondary" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>

            {EXTENSION_ID && (
              <>
                <div className="flex items-center gap-3 px-4">
                  <Separator className="flex-1" />
                  <span className="text-muted-foreground text-sm">THEN</span>
                  <Separator className="flex-1" />
                </div>
                <div>
                  <span className="flex items-center gap-3 px-4 text-muted-foreground text-sm">
                    <InfoIcon className="h-6 w-6" />
                    Open the Squib Chrome Extension and follow the instructions to add your Twitter
                    account.
                  </span>
                </div>

                <div className="px-4">
                  {!isCheckingExtension &&
                  (!isExtensionInstalled || !isChromeBrowser || !isTabActive) ? (
                    <>
                      {!isChromeBrowser ? (
                        <a
                          href={`https://chrome.google.com/webstore/detail/${EXTENSION_ID}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-input bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring inline-flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                        >
                          <ChromeIcon className="h-4 w-4" />
                          Get Chrome & Add Extension
                        </a>
                      ) : !isExtensionInstalled ? (
                        <a
                          href={`https://chrome.google.com/webstore/detail/${EXTENSION_ID}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-input bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring inline-flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                        >
                          <ChromeIcon className="h-4 w-4" />
                          Add Squib Chrome Extension
                        </a>
                      ) : !isTabActive ? (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="outline" className="w-full gap-2" disabled>
                                <ChromeIcon className="h-4 w-4" />
                                Import cookies from Squib Extension
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs">
                                Please switch to the Squib platform tab to import cookies
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ) : null}
                    </>
                  ) : (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full gap-2"
                            onClick={handleImportCookies}
                            disabled={
                              accounts.length === 0 ||
                              isImportingCookies ||
                              isCheckingExtension ||
                              !isTabActive
                            }
                            loading={isImportingCookies}
                          >
                            <ChromeIcon className="h-4 w-4" />
                            Import cookies from Squib Extension
                          </Button>
                        </TooltipTrigger>
                        {accounts.length === 0 && !isCheckingExtension && (
                          <TooltipContent>
                            <p className="max-w-xs">
                              No Twitter accounts found in extension. Please collect cookies using the
                              Squib Extension first.
                            </p>
                          </TooltipContent>
                        )}
                        {!isTabActive && (
                          <TooltipContent>
                            <p className="max-w-xs">
                              Please switch to the Squib platform tab to import cookies
                            </p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <div className="bg-destructive-background text-destructive-foreground border-destructive-border flex items-center gap-2 rounded-lg border p-3 text-sm">
            <InfoIcon className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button disabled={isLoading || isImportingCookies} variant="ghost">
              Cancel
            </Button>
          </AlertDialogCancel>
          {!EXTENSION_ID && hasExistingTwitterCredentials && (
            <Button
              type="submit"
              form="add-twitter-account-form"
              disabled={isLoading}
              loading={isLoading}
            >
              Add Account
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    
      <TwitterAccountSwitchModal
        open={showAccountSwitchModal}
        onOpenChange={setShowAccountSwitchModal}
        onProceedWithOAuth={proceedWithOAuth}
      />
    </>
  )
}
