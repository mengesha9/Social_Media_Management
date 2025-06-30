import {
  FirefliesData,
  ClaudeMeetingAnalysis,
  ClaudeParticipant,
} from "../prompts/basePrompt";
import HubSpotTaskService from "./hubspot-task-service";
import TaskNotificationService from "../slack/task-notification-service";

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
    from_where?: string;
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

interface HubSpotCompanyV2 {
  properties: Array<{
    name: string;
    value: string;
  }>;
}

interface HubSpotCompanyResponseV2 {
  companyId: number;
  properties: {
    [key: string]: {
      value: string;
      timestamp: number;
      source: string;
    };
  };
}

class HubSpotService {
  private baseUrl = "https://api.hubapi.com";
  private apiKey: string;
  private taskService: HubSpotTaskService;
  private taskNotificationService: TaskNotificationService;

  constructor() {
    this.apiKey = process.env.HUBSPOT_ACCESS_TOKEN || "";
    if (!this.apiKey) {
      console.warn("HUBSPOT_ACCESS_TOKEN not found in environment variables");
    }
    this.taskService = new HubSpotTaskService();
    this.taskNotificationService = new TaskNotificationService();
  }

  // Ensures the custom "from_where" property exists in HubSpot contacts, creating it with predefined options if missing,
  // for lead source tracking.
  async ensureFromWhereProperty(): Promise<void> {
    try {
      // Check if property already exists
      const existingProperty = await this.makeRequest(
        "/crm/v3/properties/contacts/from_where"
      );
      return;
    } catch (error: any) {
      // Property doesn't exist if we get a 404, so create it
      if (error.message.includes("404")) {
        console.log("Creating from_where custom property in HubSpot...");

        const propertyData = {
          name: "from_where",
          label: "Where did they hear about Squib?",
          type: "enumeration",
          fieldType: "select",
          description:
            "Source where the contact first heard about or found Squib",
          groupName: "contactinformation",
          options: [
            {
              label: "Rb2b",
              value: "Rb2b",
              displayOrder: 1,
            },
            {
              label: "Organic socials (X, LinkedIn, etc)",
              value: "Organic socials (X, LinkedIn, etc)",
              displayOrder: 2,
            },
            {
              label: "In person Event",
              value: "In person Event",
              displayOrder: 3,
            },
            {
              label: "Email",
              value: "Email",
              displayOrder: 4,
            },
            {
              label: "Lead Sourcing Software",
              value: "Lead Sourcing Software",
              displayOrder: 5,
            },
          ],
        };

        await this.makeRequest(
          "/crm/v3/properties/contacts",
          "POST",
          propertyData
        );
      } else {
        console.error("Error checking from_where property:", error);
        throw error;
      }
    }
  }

  // Maps Claude AI flow stage classifications to HubSpot lifecycle stage IDs, translating meeting analysis
  // into CRM-compatible lead status values.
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

    return stageMapping[claudeStage] || "lead";
  }

  // Finds Claude participant data by email address within meeting analysis results, returning matching
  // participant information or null if not found.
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

  // Makes authenticated HTTP requests to HubSpot API with error handling and optional 404 suppression,
  // returning parsed JSON response data.
  async makeRequest(
    endpoint: string,
    method: string = "GET",
    data?: any,
    suppressNotFoundErrors: boolean = false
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

        // Handle 404s more gracefully when expected
        if (response.status === 404 && suppressNotFoundErrors) {
          throw new Error(`NOT_FOUND`);
        }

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
      // Don't log NOT_FOUND errors as they're expected
      if (error instanceof Error && error.message === "NOT_FOUND") {
        throw error;
      }
      console.error("HubSpot API request failed:", error);
      throw error;
    }
  }

  // Searches HubSpot for existing contacts by email address using API lookup, returning contact data or null if not found.
  async findContactByEmail(
    email: string
  ): Promise<HubSpotContactResponse | null> {
    try {
      const result = await this.makeRequest(
        `/crm/v3/objects/contacts/${email}?idProperty=email`,
        "GET",
        undefined,
        true // Suppress 404 errors for contact lookup
      );
      return result;
    } catch (error: any) {
      // If contact doesn't exist, HubSpot returns 404
      if (error.message === "NOT_FOUND") {
        console.log(
          `📧 Contact ${email} not found in HubSpot, will create new contact`
        );
        return null;
      }
      throw error;
    }
  }

  // Creates new contacts in HubSpot with provided contact information, returning the created contact data including assigned ID.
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

  // Updates existing HubSpot contacts with new property values, modifying contact records and returning updated contact information.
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

  // Adds meeting notes to HubSpot contacts with timestamp and formatted content, creating activity records for relationship tracking.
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

  // Extracts email addresses from Fireflies meeting data by parsing participant lists and host information,
  // returning deduplicated email array.
  extractEmailsFromFirefliesData(data: FirefliesData): string[] {
    const blacklistedDomains = ["@heysquib.com", "@squiblabs.ai"];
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

  // Creates HubSpot contact objects from email addresses with Fireflies and Claude data enrichment,
  // setting lifecycle stages and lead sources.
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
    let company: string | undefined;
    let from_where: string | undefined;
    let lifecyclestage: string = "lead"; // defaulting to lead for now - we can update if we change schema

    if (claudeParticipant) {
      // Use Claude analysis data
      firstname = claudeParticipant.first_name;
      lastname = claudeParticipant.last_name;
      company = claudeParticipant.company;
      from_where = claudeParticipant.from_where || undefined;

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

    if (!company) {
      company = this.extractCompanyFromEmailDomain(email);
    }

    // Log Claude's from_where detection
    if (from_where) {
      console.log(`🎯 Claude detected source for ${email}: ${from_where}`);
    } else {
      console.log(`🤷 Claude could not determine source for ${email}`);
    }

    const contactData: HubSpotContact = {
      properties: {
        email: email,
        firstname: firstname,
        lastname: lastname,
        company: company,
        lifecyclestage: lifecyclestage,
        // Add custom property for Fireflies source
        hs_lead_status: "NEW",
      },
    };

    // Only add from_where if Claude was able to determine it
    if (from_where) {
      contactData.properties.from_where = from_where;
    }

    return contactData;
  }

  // Capitalizes the first letter of strings for proper name formatting in contact records and display purposes.
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  // Extracts company names from email domains by removing common email providers and formatting business domain names.
  private extractCompanyFromEmailDomain(email: string): string | undefined {
    const genericDomains = [
      "gmail.com",
      "yahoo.com",
      "hotmail.com",
      "outlook.com",
      "aol.com",
      "icloud.com",
      "protonmail.com",
      "mail.com",
    ];

    const domain = email.split("@")[1]?.toLowerCase();
    if (!domain || genericDomains.includes(domain)) {
      return undefined;
    }

    // Remove common TLDs and convert to proper company name
    const companyName = domain
      .replace(/\.(com|org|net|io|co|ai|tech|dev)$/, "")
      .split(/[-._]/)
      .map((part) => this.capitalize(part))
      .join(" ");

    return companyName;
  }

  // Formats Fireflies meeting data into structured notes with participant details, meeting summary,
  // and Claude analysis for HubSpot contact records.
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

  // Processes complete Fireflies meeting data by creating/updating contacts and companies, adding notes,
  // and creating follow-up tasks, returning comprehensive processing results.
  async processFirefliesData(
    firefliesData: FirefliesData,
    claudeData: ClaudeMeetingAnalysis | null = null
  ): Promise<{
    success: boolean;
    processedContacts: string[];
    processedContactIds: string[];
    errors: string[];
    contactCount: number;
    companyCount: number;
    taskCreated: boolean;
    taskId?: string;
  }> {
    // Ensure the from_where custom property exists in HubSpot
    await this.ensureFromWhereProperty();

    const emails = this.extractEmailsFromFirefliesData(firefliesData);
    const processedContacts: string[] = [];
    const processedContactIds: string[] = [];
    const errors: string[] = [];
    const processedCompanies = new Set<string>();

    for (const email of emails) {
      try {
        console.log(`Processing contact: ${email}`);

        const claudeParticipant = this.findClaudeParticipantByEmail(
          email,
          claudeData
        );

        const companyId = await this.handleCompanyForContact(
          email,
          claudeParticipant
        );

        if (companyId) {
          processedCompanies.add(companyId.toString());
        }

        // Check if contact exists
        let contact = await this.findContactByEmail(email);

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

            // Update company field if Claude has better data
            if (claudeParticipant.company) {
              updateData.company = claudeParticipant.company;
            } else if (!contact.properties.company) {
              const extractedCompany =
                this.extractCompanyFromEmailDomain(email);
              if (extractedCompany) {
                updateData.company = extractedCompany;
              }
            }

            // Always update lifecycle stage based on meeting flow stage
            const newLifecycleStage = this.mapClaudeStageToHubSpotLifecycle(
              claudeData.flow_stage
            );
            updateData.lifecyclestage = newLifecycleStage;

            // DO NOT update from_where for existing contacts - it should only be set once
            // Log if Claude detected a from_where value for existing contact
            if (claudeParticipant.from_where) {
              console.log(
                `📝 Claude detected source for existing contact ${email}: ${claudeParticipant.from_where} (not updating existing contact)`
              );
            }

            if (Object.keys(updateData).length > 0) {
              await this.updateContact(contact.id, updateData);
              console.log(
                `Updated contact ${email} with Claude data:`,
                updateData
              );
            }
          }
        }

        // Associate contact with company if both exist
        if (companyId && contact) {
          try {
            await this.associateContactWithCompany(
              contact.id,
              companyId.toString()
            );
            console.log(
              `Associated contact ${email} with company ${companyId}`
            );
          } catch (error) {
            console.warn(`Could not associate contact with company:`, error);
            // Don't fail the entire process if association fails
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
        processedContactIds.push(contact.id);
      } catch (error) {
        console.error(`Error processing contact ${email}:`, error);
        errors.push(
          `${email}: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    }

    // Create task if Claude recommends one and we have processed contacts
    let taskCreated = false;
    let taskId: string | undefined;

    if (claudeData?.task_recommendation && processedContacts.length > 0) {
      try {
        console.log(
          "Creating task based on Claude recommendation:",
          claudeData.task_recommendation
        );

        // Get contact IDs for task association
        const contactIds: string[] = [];
        for (const email of processedContacts) {
          try {
            const contact = await this.findContactByEmail(email);
            if (contact) {
              contactIds.push(contact.id);
            }
          } catch (error) {
            console.warn(`Could not find contact ID for ${email}:`, error);
          }
        }

        // Create the task
        const taskResult = await this.taskService.createTask(
          claudeData.task_recommendation,
          contactIds,
          firefliesData
        );

        if (taskResult) {
          taskCreated = true;
          taskId = taskResult.taskId;

          // Send notification about task creation
          await this.taskNotificationService.sendTaskCreatedNotification(
            claudeData.task_recommendation.title,
            taskResult.taskId,
            processedContacts,
            new Date(taskResult.reminderTimestamp),
            claudeData.task_recommendation.priority
          );
        }
      } catch (error) {
        console.error("Failed to create task:", error);
        errors.push(
          `Task creation failed: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    }

    return {
      success: errors.length === 0,
      processedContacts,
      processedContactIds,
      errors,
      contactCount: processedContacts.length,
      companyCount: processedCompanies.size,
      taskCreated,
      taskId,
    };
  }

  // Searches HubSpot for existing companies by domain name using API lookup, returning company data or null if not found.
  async findCompanyByDomain(
    domain: string
  ): Promise<HubSpotCompanyResponseV2 | null> {
    try {
      const result = await this.makeRequest(
        `/companies/v2/domains/${domain}/companies`,
        "POST",
        {
          limit: 1,
          requestOptions: {
            properties: ["name", "domain"],
          },
          offset: {
            isPrimary: true,
            companyId: 0,
          },
        }
      );

      return result.results && result.results.length > 0
        ? result.results[0]
        : null;
    } catch (error: any) {
      console.error(`Error finding company by domain ${domain}:`, error);
      return null;
    }
  }

  // Creates new companies in HubSpot with name and optional domain information, returning created company data with assigned ID.
  async createCompany(
    name: string,
    domain?: string
  ): Promise<HubSpotCompanyResponseV2> {
    const properties: Array<{ name: string; value: string }> = [
      { name: "name", value: name },
    ];

    if (domain) {
      properties.push({ name: "domain", value: domain });
    }

    const result = await this.makeRequest("/companies/v2/companies", "POST", {
      properties,
    });
    return result;
  }

  // Updates existing HubSpot company records with new name information, modifying company properties and returning updated data.
  async updateCompany(
    companyId: number,
    name: string
  ): Promise<HubSpotCompanyResponseV2> {
    const result = await this.makeRequest(
      `/companies/v2/companies/${companyId}`,
      "PUT",
      {
        properties: [{ name: "name", value: name }],
      }
    );
    return result;
  }

  // Handles company creation or lookup for contacts based on email domain and Claude participant data,
  // returning company ID for association.
  private async handleCompanyForContact(
    email: string,
    claudeParticipant: ClaudeParticipant | null
  ): Promise<number | null> {
    const domain = email.split("@")[1]?.toLowerCase();

    // Skip generic email domains
    const genericDomains = [
      "gmail.com",
      "yahoo.com",
      "hotmail.com",
      "outlook.com",
      "aol.com",
      "icloud.com",
      "protonmail.com",
      "mail.com",
    ];

    if (!domain || genericDomains.includes(domain)) {
      return null;
    }

    try {
      // Find existing company by domain
      let company = await this.findCompanyByDomain(domain);

      if (!company) {
        // Create new company
        const companyName =
          claudeParticipant?.company ||
          this.extractCompanyFromEmailDomain(email) ||
          domain;

        console.log(
          `Creating new company: ${companyName} for domain: ${domain}`
        );
        company = await this.createCompany(companyName, domain);
        console.log(`Created company with ID: ${company.companyId}`);
        return company.companyId;
      }

      // Update company name if Claude has better information
      const currentName = company.properties.name?.value;
      if (
        claudeParticipant?.company &&
        currentName !== claudeParticipant.company &&
        claudeParticipant.company.length > currentName.length
      ) {
        console.log(
          `Updating company name from "${currentName}" to "${claudeParticipant.company}"`
        );
        await this.updateCompany(company.companyId, claudeParticipant.company);
      }

      return company.companyId;
    } catch (error) {
      console.error(`Error handling company for ${email}:`, error);
      return null;
    }
  }

  // Associates HubSpot contacts with companies using API relationships, creating business connections for organizational tracking.
  async associateContactWithCompany(
    contactId: string,
    companyId: string
  ): Promise<void> {
    // Use the correct v4 associations API endpoint format
    await this.makeRequest(
      `/crm/v4/objects/contact/${contactId}/associations/company/${companyId}`,
      "PUT",
      [
        {
          associationCategory: "HUBSPOT_DEFINED",
          associationTypeId: 1, // Primary company association
        },
      ]
    );
  }
}

export default HubSpotService;
