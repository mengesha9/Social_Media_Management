export interface FirefliesData {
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

export interface ClaudeParticipant {
  email: string;
  first_name: string;
  last_name: string;
  company?: string; // Optional company name extracted from meeting content or email domain
}

export interface ClaudeMeetingAnalysis {
  participants: ClaudeParticipant[];
  flow_stage: string;
  next_possible_stage: string;
}

export abstract class BasePrompt {
  abstract buildPrompt(data: FirefliesData): string;

  protected extractEmailsFromFirefliesData(data: FirefliesData): string[] {
    const emails = new Set<string>();

    // Add host and organizer emails
    if (data.transcript.host_email) {
      emails.add(data.transcript.host_email.toLowerCase().trim());
    }
    if (data.transcript.organizer_email) {
      emails.add(data.transcript.organizer_email.toLowerCase().trim());
    }

    // Extract emails from participants array
    data.transcript.participants.forEach((participant) => {
      if (typeof participant === "string") {
        participant.split(",").forEach((email) => {
          const cleanEmail = email.toLowerCase().trim();
          if (cleanEmail && cleanEmail.includes("@")) {
            emails.add(cleanEmail);
          }
        });
      }
    });

    return Array.from(emails);
  }

  protected getResponseFormat(): string {
    return `
Return ONLY valid JSON in this exact format (no markdown, no code blocks, no extra text):
{
  "participants": [
    { 
      "email": "user@domain.com", 
      "first_name": "FirstName", 
      "last_name": "LastName",
      "company": "CompanyName" 
    }
  ],
  "flow_stage": "StageNameHere",
  "next_possible_stage": "NextStageNameHere"
}

IMPORTANT: For the company field:
- Extract company names mentioned in the meeting content (e.g., "I work at TechCorp", "We're from Acme Inc")
- If no company is mentioned in the content, derive it from the email domain (e.g., john@techcorp.com → "TechCorp")
- Convert email domains to proper company names (remove .com/.org/.net, capitalize properly)
- If the email domain is generic (gmail.com, yahoo.com, etc.), leave company as null
- Examples: techcorp.com → "TechCorp", acme-inc.com → "Acme Inc", john@gmail.com → null`;
  }
}
