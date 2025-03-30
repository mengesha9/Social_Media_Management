"use server"

const authActions = {
  signOut: async () => {
    console.log("signing out")
    return true
  },
}

export default authActions
