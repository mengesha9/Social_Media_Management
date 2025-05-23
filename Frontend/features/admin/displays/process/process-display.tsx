"use client"

import { fetchProcessInformation } from "@/mutations/admin/collections/fetchProcessInformation"

export function ProcessDisplay({
  displayData,
}: {
  displayData: Awaited<ReturnType<typeof fetchProcessInformation>>["data"]
}) {
  if (!displayData) {
    return <div>Process not found</div>
  }

  return (
    <div className="space-y-8 p-4">
      <div className="space-y-4">
        <h2 className="text-xl font-bold">User Information</h2>
        <div className="space-y-2">
          <p><strong>Full Name:</strong> {displayData.user?.fullName}</p>
          <p><strong>Email:</strong> {displayData.user?.email}</p>
          <p><strong>Created At:</strong> {displayData.user?.createdAt.toString()}</p>
          <p><strong>Email Verified:</strong> {displayData.user?.emailVerified ? "Yes" : "No"}</p>
          <p><strong>Plan:</strong> {displayData.user?.plan}</p>
          <p><strong>Timezone:</strong> {displayData.user?.timezone}</p>
          <p><strong>Agent Limit:</strong> {displayData.user?.agentLimit}</p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">Process Information</h2>
        <div className="space-y-2">
          <p><strong>Process ID:</strong> {displayData.process?.id}</p>
          <p><strong>Step:</strong> {displayData.process?.step}</p>
          <p><strong>Is Registered:</strong> {displayData.process?.isRegistered ? "Yes" : "No"}</p>
          <p><strong>Created At:</strong> {displayData.process?.createdAt.toString()}</p>
          <p><strong>Updated At:</strong> {displayData.process?.updatedAt.toString()}</p>
          <p><strong>Agent ID:</strong> {displayData.process?.agentId || "Not assigned"}</p>
        </div>
      </div>

      {displayData.businessGoals && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Business Goals</h2>
          <div className="space-y-2">
            <p><strong>Business Name:</strong> {displayData.businessGoals.businessName}</p>
            <p><strong>Business Website:</strong> {displayData.businessGoals.businessWebsite || "Not provided"}</p>
            <p><strong>Brand Type:</strong> {displayData.businessGoals.brandType}</p>
            <p><strong>Brand Voice:</strong> {displayData.businessGoals.brandVoice}</p>
            <p><strong>Vertical:</strong> {displayData.businessGoals.vertical}</p>
            <p><strong>Post Length:</strong> {displayData.businessGoals.postLength}</p>
            <p><strong>Perspective:</strong> {displayData.businessGoals.perspective}</p>
            <p><strong>Target Audience:</strong> {displayData.businessGoals.targetAudience}</p>
            <p><strong>Conversion Funnel:</strong> {displayData.businessGoals.conversionFunnel}</p>
            <p><strong>Product Description:</strong> {displayData.businessGoals.productDescription}</p>
            <p><strong>Audience Information:</strong> {displayData.businessGoals.audienceInformation}</p>
            <p><strong>Pitch Directions:</strong> {displayData.businessGoals.pitchDirections}</p>
            <p><strong>Product Explanation:</strong> {displayData.businessGoals.productExplanation}</p>
            <p><strong>Agent Focus:</strong> {displayData.businessGoals.agentFocus}</p>
            <p><strong>Competitor:</strong> {displayData.businessGoals.competitor}</p>
            <p><strong>Contact List:</strong> {displayData.businessGoals.contactList}</p>
            <div>
              <p><strong>Inspiration Websites:</strong></p>
              <ul className="list-disc pl-8">
                {displayData.businessGoals.inspirationWebsites.map((website, index) => (
                  <li key={index}>{website}</li>
                ))}
              </ul>
            </div>
            <div>
              <p><strong>Inspiration Accounts:</strong></p>
              <ul className="list-disc pl-8">
                {displayData.businessGoals.inspirationAccounts.map((account, index) => (
                  <li key={index}>{account}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
