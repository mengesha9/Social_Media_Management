// "use server"
// import { createClient } from "@/lib/utils/supabase/server"



// export const getAgentId = async () => {
//   const client = await createClient();
//   const { data } = await client.auth.getUser()
//   return JSON.stringify(data.user?.id)
// }



// export const timeStamp = async (agentId: string) => {
//   try {
//     const client = await createClient();
//     const { error } = await client
//       .from('agent_data')
//       .update({agent_id: agentId,

//     if (error) {
//       console.error("Error inserting deployment timestamp:", error);
//     } else {
//       console.log("Terms of Service accepted timestamp inserted successfully at ", new Date().toISOString());
//     }
//   } catch (err) {
//     console.error("Unexpected error:", err);
//   }
// }

