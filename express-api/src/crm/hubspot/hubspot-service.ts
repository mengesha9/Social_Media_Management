interface HubSpotContact {
  id?: string;
  properties: {
    email: string;
    firstname?: string;
    lastname?: string;
    phone?: string;
    company?: string;
    website?: string;
    lifecyclestage?: string;
    [key: string]: any;
  };
}

interface HubSpotContactResponse {
  id: string;
  properties: {
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
}

interface FirefliesData {
  transcript: {
    id: string;
    title: string;
    date: number;
    duration: number;
    transcript_url: string;
    host_email: string;
    organizer_email: string;
    meeting_link: string;
    participants: string[];
    summary: {
      short_overview: string | null;
      bullet_gist: string;
      gist: string;
    };
  };
}

class HubSpotService {
  private baseUrl = "https://api.hubapi.com";
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.HUBSPOT_ACCESS_TOKEN || "";
    if (!this.apiKey) {
      console.warn("HubSpot API key not found in environment variables");
    }
  }

  private async makeRequest(
    endpoint: string,
    method: string = "GET",
    data?: any
  ) {
    const url = `${this.baseUrl}${endpoint}`;

    const options: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
    };

    if (data && (method === "POST" || method === "PATCH" || method === "PUT")) {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `HubSpot API Error: ${response.status} ${response.statusText}`,
          errorText
        );
        throw new Error(
          `HubSpot API Error: ${response.status} ${response.statusText}`
        );
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error("HubSpot API request failed:", error);
      throw error;
    }
  }

  async findContactByEmail(
    email: string
  ): Promise<HubSpotContactResponse | null> {
    try {
      const result = await this.makeRequest(
        `/crm/v3/objects/contacts/${email}?idProperty=email`
      );
      return result;
    } catch (error: any) {
      // If contact doesn't exist, HubSpot returns 404
      if (error.message.includes("404")) {
        return null;
      }
      throw error;
    }
  }

  async createContact(
    contactData: HubSpotContact
  ): Promise<HubSpotContactResponse> {
    const result = await this.makeRequest(
      "/crm/v3/objects/contacts",
      "POST",
      contactData
    );
    return result;
  }

  async addNoteToContact(contactId: string, noteContent: string): Promise<any> {
    const noteData = {
      properties: {
        hs_note_body: noteContent,
        hs_timestamp: Date.now(),
      },
      associations: [
        {
          to: {
            id: contactId,
          },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 202, // Note to Contact association
            },
          ],
        },
      ],
    };

    const result = await this.makeRequest(
      "/crm/v3/objects/notes",
      "POST",
      noteData
    );
    return result;
  }

  extractEmailsFromFirefliesData(data: FirefliesData): string[] {
    const blacklistedDomains = ["@heysquib.com", "@squiblabs.ai"]; // TODO - if it's these domains, add them to the internal flow
    const emails = new Set<string>();

    const addEmailIfValid = (email: string) => {
      const lowerEmail = email.toLowerCase().trim();
      if (
        lowerEmail &&
        !blacklistedDomains.some((domain) => lowerEmail.endsWith(domain))
      ) {
        emails.add(lowerEmail);
      }
    };

    // Add host and organizer emails
    if (data.transcript.host_email) {
      addEmailIfValid(data.transcript.host_email);
    }
    if (data.transcript.organizer_email) {
      addEmailIfValid(data.transcript.organizer_email);
    }

    // Extract emails from participants array
    data.transcript.participants.forEach((participant) => {
      if (typeof participant === "string") {
        participant.split(",").forEach((email) => addEmailIfValid(email));
      }
    });

    return Array.from(emails);
  }

  createContactFromEmail(
    email: string,
    firefliesData: FirefliesData
  ): HubSpotContact {
    // Extract name from email if possible
    // TODO - use fireflies contact name data
    const emailPrefix = email.split("@")[0];
    const nameParts = emailPrefix.split(/[._-]/);

    const firstname = nameParts[0] ? this.capitalize(nameParts[0]) : undefined;
    const lastname = nameParts[1] ? this.capitalize(nameParts[1]) : undefined;

    return {
      properties: {
        email: email,
        firstname: firstname,
        lastname: lastname,
        lifecyclestage: "lead",
        // Add custom property for Fireflies source
        hs_lead_status: "NEW",
      },
    };
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  formatFirefliesDataForNote(data: FirefliesData): string {
    return `
🎙️ Meeting Activity from Fireflies

📅 Meeting: ${data.transcript.title}
🕐 Date: ${new Date(data.transcript.date).toLocaleDateString()}
⏱️ Duration: ${Math.round(data.transcript.duration)} minutes
🔗 Transcript: ${data.transcript.transcript_url}
🔗 Meeting Link: ${data.transcript.meeting_link}

👥 Participants:
${data.transcript.participants.join("\n")}

📝 Summary:
${data.transcript.summary.gist}

🎯 Key Points:
${data.transcript.summary.bullet_gist}

---
Automatically added from Fireflies integration
    `.trim();
  }

  async processFirefliesData(firefliesData: FirefliesData): Promise<{
    success: boolean;
    processedContacts: string[];
    errors: string[];
  }> {
    const emails = this.extractEmailsFromFirefliesData(firefliesData);
    const processedContacts: string[] = [];
    const errors: string[] = [];

    console.log(
      `Processing ${emails.length} unique emails from Fireflies data`
    );

    for (const email of emails) {
      try {
        console.log(`Processing contact: ${email}`);

        // Check if contact exists
        let contact = await this.findContactByEmail(email);

        if (!contact) {
          // Create new contact
          console.log(`Contact ${email} not found, creating new contact`);
          const newContactData = this.createContactFromEmail(
            email,
            firefliesData
          );
          contact = await this.createContact(newContactData);
          console.log(`Created new contact with ID: ${contact.id}`);
        } else {
          console.log(`Found existing contact with ID: ${contact.id}`);
        }

        // Add note with Fireflies data
        const noteContent = this.formatFirefliesDataForNote(firefliesData);
        await this.addNoteToContact(contact.id, noteContent);
        console.log(`Added meeting note to contact ${email}`);

        processedContacts.push(email);
      } catch (error) {
        console.error(`Error processing contact ${email}:`, error);
        errors.push(
          `${email}: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    }

    return {
      success: errors.length === 0,
      processedContacts,
      errors,
    };
  }
}

export default HubSpotService;
