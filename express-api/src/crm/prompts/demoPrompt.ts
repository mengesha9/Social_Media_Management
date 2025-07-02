import { BasePrompt, FirefliesData } from "./basePrompt";

// TODO: update the prompt to remove Rb2b and make Rb2b <> Slack <> Hubspot integration
export class DemoPrompt extends BasePrompt {
  buildPrompt(data: FirefliesData): string {
    const emails = this.extractEmailsFromFirefliesData(data);
    const rawTranscript = this.formatRawTranscript(data);

    return `You are an AI assistant that analyzes DEMO meeting transcripts. This meeting has already been identified as a Demo based on the title.

MEETING DATA:
- Title: ${data.transcript.title}
- Duration: ${Math.round(data.transcript.duration)} minutes
- Emails found: ${emails.join(", ")}

MEETING SUMMARY:
${data.transcript.summary.gist}

KEY POINTS:
${data.transcript.summary.bullet_gist}

RAW TRANSCRIPT:
${rawTranscript}

TASKS:

1️⃣ IDENTIFY PARTICIPANTS AND COMPANIES:
Extract first name, last name, and company information for all participants from the meeting content.
Match names to the provided emails where possible.

For participant identification:
- If emails include "mike@gymshark.com" and "smith@gymshark.com"
- And meeting content mentions "Mike Kelly" and "John Smith" frequently
- Then match: mike@gymshark.com → Mike Kelly, smith@gymshark.com → John Smith

For company identification:
- First, look for company names mentioned in the meeting content (e.g., "I work at TechCorp", "We're from Acme Inc", "At our company, RetailPlus...")
- If no company is mentioned in the content, derive it from the email domain
- Convert email domains to proper company names: techcorp.com → "TechCorp", retail-plus.com → "Retail Plus"
- For generic email domains (gmail.com, yahoo.com, hotmail.com, outlook.com), set company to null
- Remove common domain extensions (.com, .org, .net, .io, .co) and capitalize properly

If you cannot determine a name from the content, extract the best guess from the email prefix.

2️⃣ DETECT SOURCE (WHERE THEY HEARD ABOUT SQUIB):
Listen carefully for mentions of how the external participants discovered or heard about Squib. Look for phrases like:

**Rb2b**: "Found you through Rb2b", "Rb2b reached out", "Rb2b notification"

**Organic socials (X, LinkedIn, etc)**: "Saw your post on LinkedIn", "Found you on Twitter", "Saw your content on X", "LinkedIn post", "Social media", "Your LinkedIn profile"

**In person Event**: "Met at the conference", "Trade show", "Networking event", "Summit", "We met at [event name]", "Conference", "In-person meeting"

**Email**: "Got your email", "Your outreach", "Cold email", "Email campaign", "Email outbound", "Email you sent"

**Lead Sourcing Software**: "Apollo", "ZoomInfo", "Sales Navigator", "Outreach", "SalesLoft", "HubSpot", "Lead generation tool", "Found through [tool name]"

Set to null if you cannot determine the source from the meeting content. Only use the exact values provided above.

3️⃣ DETERMINE DEMO OUTCOME AND NEXT STAGE:
Since this is a DEMO meeting, analyze the content to determine the most likely next stage based on how the demo went:

**Successful Demo Indicators:**
- Positive feedback about features
- Questions about pricing, implementation, or timeline
- Discussion of next steps or follow-up meetings
- Technical questions showing deeper interest
- Multiple stakeholders engaged

**Unsuccessful Demo Indicators:**
- Concerns about fit or capabilities
- Silence or lack of engagement
- "We'll think about it" without specifics
- Major objections not addressed
- Budget concerns raised

NEXT STAGE OPTIONS FOR DEMO:

**Discovery** - If the prospect needs more qualification or requirements gathering
- Indicators: "We need to understand our needs better", "Let's discuss our requirements in detail"

**Quick Chat** - For scheduling follow-ups or brief clarification
- Indicators: "Let's schedule a quick call next week", "Can we discuss pricing briefly?"

**Customer** - If they're ready to move forward (rare but possible)
- Indicators: "We're ready to proceed", "Send us the contract", "When can we start?"

**Future** - If they're interested but not ready yet
- Indicators: "We'll revisit this next quarter", "Interesting but not right now", "Keep us in the loop"

**Lost/Do Not Contact** - If there's clearly no fit
- Indicators: "This doesn't meet our needs", "We're going with another solution", "Not interested"

ANALYSIS APPROACH:
1. Since this is confirmed as a Demo, set flow_stage to "Demo"
2. Focus on understanding the demo outcome from the conversation
3. Identify engagement level and buying signals
4. Select the most appropriate next stage based on the demo results

${this.getResponseFormat()}`;
  }
}
