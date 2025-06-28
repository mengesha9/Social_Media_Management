import React from "react";
import { getCRMContacts } from "@/fetches/crm/getCRMContacts";
import { getCRMStats } from "@/fetches/crm/getCRMStats";
import { getFirefliesDashboardData } from "@/fetches/admin/getFirefliesAnalytics";
import CRMPanelClient from "./crm-panel-client";

export default async function CRMPanel() {
  // Get date range for last 30 days
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Fetch contacts, stats, and analytics data in parallel
  const [contactsResult, statsResult, analyticsResult] = await Promise.all([
    getCRMContacts(),
    getCRMStats(),
    getFirefliesDashboardData(startDate, endDate),
  ]);

  console.log("CRM Contacts Result:", contactsResult);
  console.log("Analytics Result:", analyticsResult);

  if (contactsResult.error || statsResult.error) {
    return (
      <div className="p-6">
        <h1>CRM Data Fetch Error</h1>
        <p>Error: {contactsResult.error || statsResult.error}</p>
      </div>
    );
  }

  // Data is already transformed by the server-side function
  const transformedContacts = contactsResult.data;

  return (
    <div className="p-6">
      <CRMPanelClient 
        initialContacts={transformedContacts} 
        initialStats={statsResult.data}
        initialAnalyticsData={analyticsResult.data}
        analyticsError={analyticsResult.error}
        error={null}
      />
    </div>
  );
}
