import logger from "@squib/logger";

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
    sentences?: Array<{
      index: number;
      speaker_name: string;
      speaker_id: string;
      text: string;
      raw_text: string;
      start_time: number;
      end_time: number;
    }>;
  };
}

// Valid options for where the contact found/heard of Squib
export type FromWhereSource =
  | "Rb2b"
  | "Organic socials (X, LinkedIn, etc)"
  | "In person Event"
  | "Email"
  | "Lead Sourcing Software"
  | null; // null when Claude cannot determine the source

export interface ClaudeParticipant {
  email: string;
  first_name: string;
  last_name: string;
  company?: string; // Optional company name extracted from meeting content or email domain
  from_where?: FromWhereSource; // Where the contact found/heard of Squib
}

export interface ClaudeTaskRecommendation {
  task_type:
    | "follow_up"
    | "demo_prep"
    | "proposal"
    | "check_in"
    | "contract_review"
    | "custom";
  title: string;
  notes: string;
  days_until_reminder: number; // How many days from now to schedule the reminder
  priority: "low" | "medium" | "high";
}

export interface ClaudeMeetingAnalysis {
  participants: ClaudeParticipant[];
  flow_stage: string;
  next_possible_stage: string;
  task_recommendation?: ClaudeTaskRecommendation;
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

  protected formatRawTranscript(data: FirefliesData): string {
    try {
      if (
        !data.transcript.sentences ||
        data.transcript.sentences.length === 0
      ) {
        return "No raw transcript available.";
      }

      // Format timestamp from seconds to MM:SS
      const formatTime = (seconds: number): string => {
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
      };

      // Group sentences by speaker segments to avoid repetitive speaker names
      const formattedLines: string[] = [];
      let currentSpeaker = "";
      let currentSegment = "";

      data.transcript.sentences.forEach((sentence) => {
        const timestamp = formatTime(sentence.start_time);
        const speaker = sentence.speaker_name || "Unknown Speaker";
        const text = sentence.text || sentence.raw_text || "";

        if (speaker !== currentSpeaker) {
          // New speaker, finish previous segment and start new one
          if (currentSegment) {
            formattedLines.push(currentSegment);
          }
          currentSpeaker = speaker;
          currentSegment = `[${timestamp}] ${speaker}: ${text}`;
        } else {
          // Same speaker, continue the segment
          currentSegment += ` ${text}`;
        }
      });

      // Add the last segment
      if (currentSegment) {
        formattedLines.push(currentSegment);
      }

      return formattedLines.join("\n");
    } catch (error) {
      logger.error("Error formatting raw transcript:", error);
      return "Error formatting raw transcript.";
    }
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
      "company": "CompanyName",
      "from_where": "Source" 
    }
  ],
  "flow_stage": "StageNameHere",
  "next_possible_stage": "NextStageNameHere",
  "task_recommendation": {
    "task_type": "follow_up",
    "title": "An accurate title for the task",
    "notes": "Detailed notes about what to follow up on and context from the meeting. This should be 2-4 sentences in length.",
    "days_until_reminder": 3,
    "priority": "high",
  }
}

IMPORTANT: For the company field:
- Extract company names mentioned in the meeting content (e.g., "I work at TechCorp", "We're from Acme Inc")
- If no company is mentioned in the content, derive it from the email domain (e.g., john@techcorp.com → "TechCorp")
- Convert email domains to proper company names (remove .com/.org/.net, capitalize properly)
- If the email domain is generic (gmail.com, yahoo.com, etc.), leave company as null
- Examples: techcorp.com → "TechCorp", acme-inc.com → "Acme Inc", john@gmail.com → null

IMPORTANT: For the from_where field (where the contact found/heard of Squib):
- Listen carefully for mentions of how they discovered Squib in the meeting content
- Valid options ONLY: "Rb2b", "Organic socials (X, LinkedIn, etc)", "In person Event", "Email", "Lead Sourcing Software"
- Set to null if you cannot determine the source from the meeting content
- Look for phrases like: "I saw your post on LinkedIn", "Got your email", "We met at the conference", "Found you through Rb2b", "Apollo/ZoomInfo/etc. showed your company"
- Examples: "saw on Twitter" → "Organic socials (X, LinkedIn, etc)", "your cold email" → "Email", "trade show" → "In person Event"

IMPORTANT: For the task_recommendation field:
- Analyze the meeting content and outcome to suggest an appropriate follow-up task
- task_type options: "follow_up", "demo_prep", "proposal", "check_in", "contract_review", "custom"
- title: Clear, actionable task title (e.g., "Send pricing proposal", "Schedule product demo")
- notes: Detailed context from the meeting about what needs to be done and why
- days_until_reminder: How many days from now to remind (1-30 days, typically 1-7 for urgent, 7-14 for normal follow-ups)
- priority: "low" for informational, "medium" for standard follow-ups, "high" for urgent/time-sensitive
- Only include task_recommendation if there's a clear next action item from the meeting`;
  }
}
