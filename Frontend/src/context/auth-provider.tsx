"use client"

import { createContext, useContext, useEffect, useState } from "react"
import {
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  browserSessionPersistence,
} from "firebase/auth"
import { auth as CLIENT_AUTH } from "@/lib/firebase/firebase"
import { useRouter } from "next/navigation"
import { z } from "zod"
import { onboardingSchema } from "@/features/agents/lib/schemas"

type UserWithClaims = User & {
  claims: {
    completed_onboarding: boolean
    access_agents: boolean
    access_marketplace: boolean
  }
}

interface AuthContextType {
  user: UserWithClaims | null
  loading: boolean
  signIn: (
    email: string,
    password: string
  ) => Promise<{
    success: boolean
    role?: string
    error?: string
  }>
  signUp: (
    role: "agent" | "contractor" | "company",
    data: any
  ) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
  sendVerificationEmail: () => Promise<{ success: boolean; error?: string }>
  completeOnboarding: (
    data: z.infer<typeof onboardingSchema>
  ) => Promise<{ success: boolean; error?: string }>
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType)

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserWithClaims | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = CLIENT_AUTH.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) {
        // Check for existing session if no Firebase user
        try {
          const sessionRes = await fetch("/api/auth/session", {
            method: "GET",
            credentials: "include", // Important! This includes cookies in the request
          })

          if (sessionRes.ok) {
            const sessionData = await sessionRes.json()
            if (sessionData.user) {
              console.log("Session data: ", sessionData.user)
              setUser(sessionData.user)
            } else {
              setUser(null)
            }
          } else {
            setUser(null)
          }
        } catch (error) {
          console.error("Failed to check session:", error)
          setUser(null)
        }
      } else {
        setUser(firebaseUser as UserWithClaims)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    try {
      await CLIENT_AUTH.setPersistence(browserSessionPersistence)
      const userCredential = await signInWithEmailAndPassword(
        CLIENT_AUTH,
        email,
        password
      )
      const token = await userCredential.user.getIdToken(true)
      const res = await fetch(
        `${process.env.NODE_ENV === "production" ? "https://accounts.heysquib.com" : "http://accounts.localhost.com:3000"}/api/auth/session`,
        {
          method: "POST",
          body: JSON.stringify({ token }),
        }
      )
      const json = await res.json()
      console.log(json)
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.code }
    }
  }

  const signUp = async (
    role: "agent" | "contractor" | "company",
    data: any
  ) => {
    try {
      // Create user in Firebase
      await CLIENT_AUTH.setPersistence(browserSessionPersistence)
      const userCredential = await createUserWithEmailAndPassword(
        CLIENT_AUTH,
        data.email,
        data.password
      )

      const res = await fetch(
        `${process.env.NODE_ENV === "production" ? "https://accounts.heysquib.com" : "http://accounts.localhost.com:3000"}/api/auth/sign-up`,
        {
          method: "POST",
          body: JSON.stringify({
            email: data.email,
            name: data.name,
            uid: userCredential.user.uid,
            role: "agent",
          }),
        }
      )

      if (res.status !== 200) {
        const json = await res.json()
        console.log(json)
        return { success: false, error: json.error }
      }

      // Get fresh token and set server session
      const token = await userCredential.user.getIdToken(true)

      const cookieRes = await fetch(
        `${process.env.NODE_ENV === "production" ? "https://accounts.heysquib.com" : "http://accounts.localhost.com:3000"}/api/auth/session`,
        {
          method: "POST",
          body: JSON.stringify({ token }),
        }
      )
      const cookieJson = await cookieRes.json()
      console.log(cookieJson)
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.code }
    }
  }

  const sendVerificationEmail = async () => {
    const res = await fetch("/api/auth/send-verification-email", {
      method: "POST",
      body: JSON.stringify({ email: user!.email }),
    })
    if (res.status === 200) {
      return { success: true }
    } else {
      const json = await res.json()
      return { success: false, error: json.error }
    }
  }

  const signOut = async () => {
    try {
      console.log("signing out")
      const res = await fetch(`/api/auth/sign-out`, {
        method: "POST",
      })
      router.refresh()
    } catch (error: any) {
      throw new Error(error.message)
    }
  }

  const completeOnboarding = async (data: z.infer<typeof onboardingSchema>) => {
    const baseUrl =
      process.env.NODE_ENV === "production"
        ? "https://accounts.heysquib.com"
        : "http://accounts.localhost.com:3000"

    const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: "GET",
      credentials: "include",
    })
    const sessionData = await sessionRes.json()
    console.log("Current session:", sessionData)

    const res = await fetch(`${baseUrl}/api/auth/complete-onboarding`, {
      method: "POST",
      body: JSON.stringify(data),
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    })

    if (res.ok) {
      const token = await CLIENT_AUTH.currentUser?.getIdTokenResult(true)
      if (!token) {
        return { success: false, error: "No token found" }
      }
      const cookieRes = await fetch(
        `${process.env.NODE_ENV === "production" ? "https://accounts.heysquib.com" : "http://accounts.localhost.com:3000"}/api/auth/session`,
        {
          method: "POST",
          body: JSON.stringify({ token: token.token }),
        }
      )
      const cookieJson = await cookieRes.json()
      console.log(cookieJson)
      return { success: true }
    } else {
      const json = await res.json()
      console.error(json)
      return { success: false, error: json.error }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        completeOnboarding,
        sendVerificationEmail,
        loading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
