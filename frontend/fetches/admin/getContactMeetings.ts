import "server-only";

export async function getContactMeetings(contactId: string) {
  try {
    const response = await fetch(`/api/admin/crm/contacts/${contactId}/meetings`);
    const data = await response.json();
    
    if (data.success) {
      return {
        data: data.data,
        error: null,
      };
    } else {
      return {
        data: null,
        error: data.error || "Failed to fetch contact meetings",
      };
    }
  } catch (error) {
    console.error("Failed to fetch contact meetings:", error);
    return {
      data: null,
      error: "Failed to fetch contact meetings",
    };
  }
}