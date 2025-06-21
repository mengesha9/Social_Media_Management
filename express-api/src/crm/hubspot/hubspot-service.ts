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

// Add interfaces for Claude data integration
interface ClaudeParticipant {
  email: string;
  first_name: string;
  last_name: string;
}

interface ClaudeMeetingAnalysis {
  participants: ClaudeParticipant[];
  flow_stage: string;
  next_possible_stage: string;
}

class HubSpotService {
  private baseUrl = "https://api.hubapi.com";
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.HUBSPOT_ACCESS_TOKEN || "";
    if (!this.apiKey) {
      console.warn("HUBSPOT_ACCESS_TOKEN not found in environment variables");
    }
  }

  // Map Claude flow stages to HubSpot lifecycle stage IDs
  private mapClaudeStageToHubSpotLifecycle(claudeStage: string): string {
    const stageMapping: { [key: string]: string } = {
      Demo: "1097722021",
      Discovery: "1097722023",
      Networking: "1097822116",
      "Quick Chat": "1097746466",
      Hiring: "1097746465",
      "Catch All": "other",
      Customer: "customer",
      "Lost/Do not contact": "1092753924",
      Future: "1097251753",
      Internal: "1097722022",
    };

    // Return the mapped HubSpot ID or default to 'lead' if not found
    return stageMapping[claudeStage] || "lead";
  }

  // Find Claude participant data by email
  private findClaudeParticipantByEmail(
    email: string,
    claudeData: ClaudeMeetingAnalysis | null
  ): ClaudeParticipant | null {
    if (!claudeData || !claudeData.participants) {
      return null;
    }

    return (
      claudeData.participants.find(
        (participant) => participant.email.toLowerCase() === email.toLowerCase()
      ) || null
    );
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

  async updateContact(
    contactId: string,
    updateData: Partial<HubSpotContact["properties"]>
  ): Promise<HubSpotContactResponse> {
    const result = await this.makeRequest(
      `/crm/v3/objects/contacts/${contactId}`,
      "PATCH",
      { properties: updateData }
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
    firefliesData: FirefliesData,
    claudeData: ClaudeMeetingAnalysis | null = null
  ): HubSpotContact {
    // Try to get participant data from Claude analysis first
    const claudeParticipant = this.findClaudeParticipantByEmail(
      email,
      claudeData
    );

    let firstname: string | undefined;
    let lastname: string | undefined;
    let lifecyclestage: string = "lead"; // default

    if (claudeParticipant) {
      // Use Claude analysis data
      firstname = claudeParticipant.first_name;
      lastname = claudeParticipant.last_name;

      // Map Claude flow stage to HubSpot lifecycle stage
      if (claudeData?.flow_stage) {
        lifecyclestage = this.mapClaudeStageToHubSpotLifecycle(
          claudeData.flow_stage
        );
      }
    } else {
      // Fallback to extracting name from email if Claude analysis is not available
      const emailPrefix = email.split("@")[0];
      const nameParts = emailPrefix.split(/[._-]/);
      firstname = nameParts[0] ? this.capitalize(nameParts[0]) : undefined;
      lastname = nameParts[1] ? this.capitalize(nameParts[1]) : undefined;
    }

    return {
      properties: {
        email: email,
        firstname: firstname,
        lastname: lastname,
        lifecyclestage: lifecyclestage,
        // Add custom property for Fireflies source
        hs_lead_status: "NEW",
      },
    };
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  formatFirefliesDataForNote(
    data: FirefliesData,
    claudeData: ClaudeMeetingAnalysis | null = null
  ): string {
    let noteContent = `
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
${data.transcript.summary.bullet_gist}`;

    // Add Claude analysis data if available
    if (claudeData) {
      noteContent += `

🤖 AI Analysis:
📊 Meeting Stage: ${claudeData.flow_stage}
🔄 Next Possible Stage: ${claudeData.next_possible_stage}

👤 Identified Participants:
${claudeData.participants.map((p) => `${p.first_name} ${p.last_name} (${p.email})`).join("\n")}`;
    }

    noteContent += `

---
Automatically added from Fireflies integration${claudeData ? " with AI analysis" : ""}`;

    return noteContent.trim();
  }

  async processFirefliesData(
    firefliesData: FirefliesData,
    claudeData: ClaudeMeetingAnalysis | null = null
  ): Promise<{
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

    if (claudeData) {
      console.log(
        `Using Claude analysis data for flow stage: ${claudeData.flow_stage}`
      );
    }

    for (const email of emails) {
      try {
        console.log(`Processing contact: ${email}`);

        // Check if contact exists
        let contact = await this.findContactByEmail(email);
        const claudeParticipant = this.findClaudeParticipantByEmail(
          email,
          claudeData
        );

        if (!contact) {
          // Create new contact with Claude data
          console.log(`Contact ${email} not found, creating new contact`);
          const newContactData = this.createContactFromEmail(
            email,
            firefliesData,
            claudeData
          );
          contact = await this.createContact(newContactData);
          console.log(
            `Created new contact with ID: ${contact.id} using Claude data:`,
            {
              firstname: newContactData.properties.firstname,
              lastname: newContactData.properties.lastname,
              lifecyclestage: newContactData.properties.lifecyclestage,
            }
          );
        } else {
          console.log(`Found existing contact with ID: ${contact.id}`);

          // Update existing contact with Claude data if available
          if (claudeParticipant && claudeData?.flow_stage) {
            const updateData: Partial<HubSpotContact["properties"]> = {};

            // Update names if they're missing or if Claude has better data
            if (!contact.properties.firstname && claudeParticipant.first_name) {
              updateData.firstname = claudeParticipant.first_name;
            }
            if (!contact.properties.lastname && claudeParticipant.last_name) {
              updateData.lastname = claudeParticipant.last_name;
            }

            // Always update lifecycle stage based on meeting flow stage
            const newLifecycleStage = this.mapClaudeStageToHubSpotLifecycle(
              claudeData.flow_stage
            );
            updateData.lifecyclestage = newLifecycleStage;

            if (Object.keys(updateData).length > 0) {
              await this.updateContact(contact.id, updateData);
              console.log(
                `Updated contact ${email} with Claude data:`,
                updateData
              );
            }
          }
        }

        // Add note with Fireflies data (enhanced with Claude analysis)
        const noteContent = this.formatFirefliesDataForNote(
          firefliesData,
          claudeData
        );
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
