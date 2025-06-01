import { createClient } from "@/lib/supabase/server"
import InnerFlowgladProvider from "./inner-flowglad-provider"

const FlowgladProvider = async ({
  children,
}: {
  children: React.ReactNode
}) => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <InnerFlowgladProvider loadBilling={!!user}>
      {children}
    </InnerFlowgladProvider>
  )
}
export default FlowgladProvider
