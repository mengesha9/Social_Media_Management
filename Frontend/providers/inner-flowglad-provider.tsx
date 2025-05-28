"use client"

import { FlowgladProvider } from "@flowglad/nextjs"

const InnerFlowgladProvider = ({
  children,
  loadBilling,
}: {
  children: React.ReactNode
  loadBilling: boolean
}) => {
  return (
    <FlowgladProvider loadBilling={loadBilling}>{children}</FlowgladProvider>
  )
}

export default InnerFlowgladProvider
