
"use server"
import { createServerClient } from "@supabase/ssr"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"



export async function deleteUser() {

  const cookieStore = await cookies()
  const client =  createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
      },
    }
    
  )


    const user_id = await client.auth.getUser()
    console.log("Retrieved user ID:", user_id.data.user?.id)
  
  if (!user_id.data.user?.id) {
    console.error("User ID is undefined or null.")
    return { error: "User ID is undefined or null." }
  }

  const { data, error } = await client.auth.admin.deleteUser(user_id.data.user.id)
  console.log("Delete user response data:", data)

  if (error) {
    console.error("Error deleting user:", error)
    return { error }
  }

  // Redirect to login page after successful deletion
  redirect('/login')

}





