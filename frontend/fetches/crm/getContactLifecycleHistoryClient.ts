import { ContactLifecycleJourney } from "./getContactLifecycleHistory"

/**
 * Fetch lifecycle history for a specific contact (client-side)
 */
export async function fetchContactLifecycleHistory(
  contactId: string,
): Promise<ContactLifecycleJourney | null> {
  try {
    const response = await fetch(
      `/api/admin/crm/lifecycle-history?action=single&contactId=${contactId}`,
    )

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const result = await response.json()
    return result.success ? result.data : null
  } catch (error) {
    return null
  }
}
