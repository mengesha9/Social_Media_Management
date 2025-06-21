import Anthropic from "@anthropic-ai/sdk";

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

class ClaudeService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || "",
    });

    if (!process.env.ANTHROPIC_API_KEY) {
      console.warn("ANTHROPIC_API_KEY not found in environment variables");
    }
  }

  // TODO - remove this because we're doing it in hubspot-service
  private extractEmailsFromFirefliesData(data: FirefliesData): string[] {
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

  private buildPrompt(data: FirefliesData): string {
    const emails = this.extractEmailsFromFirefliesData(data);

    return `You are an AI assistant that analyzes meeting transcripts to identify participants and classify meeting stages.

MEETING DATA:
- Title: ${data.transcript.title}
- Duration: ${Math.round(data.transcript.duration)} minutes
- Emails found: ${emails.join(", ")}

MEETING SUMMARY:
${data.transcript.summary.gist}

KEY POINTS:
${data.transcript.summary.bullet_gist}

TASKS:

1️⃣ IDENTIFY PARTICIPANTS:
Extract first and last names of all participants from the meeting content.
Match names to the provided emails where possible.

For example:
- If emails include "mike@gymshark.com" and "smith@gymshark.com"
- And meeting content mentions "Mike Kelly" and "John Smith" frequently
- Then match: mike@gymshark.com → Mike Kelly, smith@gymshark.com → John Smith

If you cannot determine a name from the content, extract the best guess from the email prefix.

2️⃣ CLASSIFY MEETING FLOW STAGE:
Analyze the meeting transcript and determine which stage this call belongs to. Choose the stage that best matches the primary purpose and content of the meeting.

DETAILED STAGE DEFINITIONS:

**Demo**: Product or service demonstrations
- Characteristics: Screen sharing, feature walkthroughs, live demonstrations
- Content includes: Product capabilities, platform walkthroughs, feature showcases
- Purpose: Showcasing solutions, proving value proposition
- Participants: Often includes technical stakeholders

**Discovery**: Needs assessment and qualification calls  
- Characteristics: Question-heavy conversations, pain point identification
- Content includes: "Tell me about your current process...", "What challenges are you facing?"
- Purpose: Understanding requirements, budget, timeline, decision-making process
- Participants: Decision makers, end users

**Networking**: Relationship building and introductory meetings
- Characteristics: Getting-to-know-you conversations, industry discussions
- Content includes: Background sharing, company introductions, mutual connections
- Purpose: Building rapport, exploring potential collaboration
- Participants: Various stakeholders, often through referrals

**Quick Chat**: Brief status updates and informal check-ins
- Characteristics: Short, informal conversations, status updates
- Content includes: Quick questions, scheduling, brief updates
- Purpose: Maintaining momentum, quick clarifications
- Duration: Usually 15 minutes or less (but can be longer)
- Participants: Established contacts

**Hiring**: Recruitment and interview processes
- Characteristics: Candidate evaluation, role discussions, company culture
- Content includes: Experience review, role requirements, compensation
- Purpose: Assessing fit for positions
- Participants: HR, hiring managers, candidates

**Customer**: All meetings after a deal is closed (already a paying customer)
- Characteristics: Implementation, support, expansion discussions
- Content includes: Project planning, training, success metrics, additional and support needs
- Purpose: Ensuring success and identifying growth opportunities
- Participants: Account managers, implementation teams, customer success, users

**Future**: Leads who are interested or potentially interested but not yet a customer
- Characteristics: Interest in the product or service, but not ready to buy yet because of various factors
- Content includes: "We will revisit this next quarter", "Send me some more information", "We are evaluating options", "Not ready right now", "Need more internal alignment"
- Purpose: To follow up with the lead to see if they are interested in becoming a customer
- Participants: Account managers, sales team, users

**Internal**: Company internal meetings
- Characteristics: Team coordination, strategy, planning
- Content includes: Project updates, internal processes, team discussions
- Purpose: Internal alignment and planning
- Participants: Internal team members only

**Lost/Do Not Contact**: Meetings where the lead is not interested in the product or service
- Characteristics: No sales opportunity or no fit
- Content includes: No interest, no fit, no sales opportunity
- Purpose: A harsh rejection fallback
- Use only when other categories don't clearly apply AND the lead is not interested whatsoever (no fit)

**Catch All**: Meetings that don't fit standard categories
- Characteristics: Mixed purposes, unique situations
- Purpose: Fallback for ambiguous meetings
- Use only when other categories don't clearly apply

NEXT STAGE LOGIC:
Determine the most likely next stage based on meeting outcomes and sales process flow:

**Demo** typically leads to:
1. Discovery (if needs weren't fully understood)
2. Quick Chat (follow-up discussion)
3. Post Conversion (if deal closed)
4. Not Interested (if no fit identified)

**Discovery** typically leads to:
1. Demo (once needs are qualified)
2. Quick Chat (scheduling next steps)
3. Networking (relationship building needed)
4. Not Interested (if not qualified)

**Networking** typically leads to:
1. Discovery (if potential identified)
2. Demo (if ready to see solution)
3. Quick Chat (maintaining connection)
4. Not Interested (if no opportunity)

**Quick Chat** typically leads to:
1. Demo (ready for presentation)
2. Discovery (need deeper qualification)
3. Post Conversion (existing customer)
4. Not Interested (lost interest)

**Hiring** typically leads to:
1. Hiring (next interview round)
2. Quick Chat (follow-up discussion)
3. Not Interested (not a fit)

**Post Conversion** typically leads to:
1. Post Conversion (ongoing relationship)
2. Support (technical assistance needed)
3. Quick Chat (regular check-ins)

**Internal** typically leads to:
1. Internal (follow-up meetings)
2. Quick Chat (action items)

**Catch All** can lead to any stage as appropriate.

ANALYSIS APPROACH:
1. Read the meeting content carefully
2. Identify key conversation themes and objectives
3. Match against stage characteristics above
4. Consider meeting duration and participant types
5. Select the best-fitting primary stage
6. Choose the most logical next stage based on meeting outcomes

IMPORTANT: Base your classification on the actual content and purpose of the meeting, not just the title.

Return ONLY valid JSON in this exact format (no markdown, no code blocks, no extra text):
{
  "participants": [
    { "email": "user@domain.com", "first_name": "FirstName", "last_name": "LastName" }
  ],
  "flow_stage": "StageNameHere",
  "next_possible_stage": "NextStageNameHere"
}`;
  }

  async analyzeMeeting(
    firefliesData: FirefliesData
  ): Promise<ClaudeMeetingAnalysis | null> {
    try {
      console.log("🤖 Starting Claude analysis of meeting data...");

      const prompt = this.buildPrompt(firefliesData);
      console.log("📝 Prompt length:", prompt.length, "characters");

      const message = await this.client.messages.create({
        model: "claude-3-7-sonnet-20250219",
        max_tokens: 10000,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      const response = message.content[0];
      if (response.type !== "text") {
        throw new Error("Unexpected response type from Claude");
      }

      console.log(
        "🔍 Raw Claude response:",
        response.text.substring(0, 200) + "..."
      );

      // Extract JSON from markdown code blocks if present
      let jsonText = response.text.trim();

      // Check if response is wrapped in markdown code blocks
      if (jsonText.startsWith("```json")) {
        // Extract content between ```json and ```
        const jsonMatch = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          jsonText = jsonMatch[1].trim();
        }
      } else if (jsonText.startsWith("```")) {
        // Handle generic code blocks
        const codeMatch = jsonText.match(/```\s*([\s\S]*?)\s*```/);
        if (codeMatch) {
          jsonText = codeMatch[1].trim();
        }
      }

      // Parse the extracted JSON
      const analysis = JSON.parse(jsonText) as ClaudeMeetingAnalysis;

      console.log("✅ Claude analysis completed successfully");
      return analysis;
    } catch (error) {
      console.error("❌ Claude analysis failed:", error);
      return null;
    }
  }
}

export default ClaudeService;
