"use client"
import { createClient } from "@/lib/utils/supabase/client"
import { User } from "@supabase/supabase-js"
import { useEffect, useState } from "react"

export default function useUser() {
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    const getUser = async () => {
      const supabase = createClient()
      const user = await supabase.auth.getUser()
      if (user.data.user) {
        setUser(user.data.user)
      }
    }
    getUser()
  }, [])

  return { user }
}
