import React from "react"
import CRMPanelClient from "./crm-panel-client"
import { getFirefliesDashboardData } from "@/fetches/admin/getFirefliesAnalytics"
import checkIsAdmin from "@/fetches/checkIsAdmin"

export default async function CRMPanel() {
  const isAdmin = await checkIsAdmin()
  
  if (!isAdmin) {
    return (
      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
        <h3 className="text-yellow-800 font-semibold">Access Denied</h3>
        <p className="text-yellow-600 mt-2">
          You need admin privileges to access the CRM analytics dashboard.
        </p>
      </div>
    )
  }

  // Fetch Fireflies dashboard data
  // For now, we'll fetch last 30 days of data
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 60)
  const startDate = thirtyDaysAgo.toISOString().split('T')[0] // YYYY-MM-DD format
  const endDate = new Date().toISOString().split('T')[0]

  const { data, error } = await getFirefliesDashboardData(startDate, endDate)

  return (
    <div className="p-6">
      <CRMPanelClient initialData={data} error={error} />
    </div>
  )
}
