import React from "react";
import { getCRMContacts } from "../../../fetches/crm/getCRMContacts";
import { getCRMStats } from "../../../fetches/crm/getCRMStats";

export default async function CRMPanel() {
  // Fetch contacts and stats
  const [contactsResult, statsResult] = await Promise.all([
    getCRMContacts(),
    getCRMStats(),
  ]);
  console.log(contactsResult, statsResult)

  if (contactsResult.error || statsResult.error) {
    return (
      <div className="p-6">
        <h1>CRM Data Fetch Error</h1>
        <p>Error: {contactsResult.error || statsResult.error}</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1>CRM Data</h1>
      
      <h2>Stats:</h2>
      <pre>{JSON.stringify(statsResult.data, null, 2)}</pre>
      
      <h2>Contacts ({contactsResult.total}):</h2>
      <pre>{JSON.stringify(contactsResult.data, null, 2)}</pre>
    </div>
  );
}
