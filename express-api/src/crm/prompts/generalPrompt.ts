import { BasePrompt, FirefliesData } from "./basePrompt";

export class GeneralPrompt extends BasePrompt {
  buildPrompt(data: FirefliesData): string {
    const emails = this.extractEmailsFromFirefliesData(data);
    const rawTranscript = this.formatRawTranscript(data);

    return `You are an AI assistant that analyzes meeting transcripts to identify participants and classify meeting stages.

MEETING DATA:
- Title: ${data.transcript.title}
- Duration: ${Math.round(data.transcript.duration)} minutes
- Emails found: ${emails.join(", ")}
- Organizer email: ${data.transcript.organizer_email}
- Host email: ${data.transcript.host_email}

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

3️⃣ CLASSIFY MEETING FLOW STAGE:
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

${this.getResponseFormat()}`;
  }
}
