import Anthropic from "@anthropic-ai/sdk";
import { TaskScheduleData } from "../hubspot/hubspot-task-service";

export interface EmailGenerationRequest {
  taskData: TaskScheduleData;
  additionalContext?: string;
}

export interface GeneratedEmail {
  subject: string;
  body: string;
  tone: "professional" | "friendly" | "urgent";
  estimatedSendTime?: string;
}

export interface EmailGenerationResult {
  success: boolean;
  email?: GeneratedEmail;
  error?: string;
}

class EmailGeneratorService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || "",
    });

    if (!process.env.ANTHROPIC_API_KEY) {
      console.warn("ANTHROPIC_API_KEY not found in environment variables");
    }
  }

  // Generates AI-powered email content for task reminders using Claude,
  // creating professional email templates with personalized content based on task context and returning formatted email data.
  async generateEmailForTask(
    request: EmailGenerationRequest
  ): Promise<EmailGenerationResult> {
    try {
      console.log("🤖 Starting Claude email generation for task...");

      const prompt = this.buildEmailGenerationPrompt(request);
      console.log(
        "📝 Email generation prompt length:",
        prompt.length,
        "characters"
      );

      const message = await this.client.messages.create({
        model: "claude-3-7-sonnet-20250219",
        max_tokens: 4000,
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
        "🔍 Raw Claude email response:",
        response.text.substring(0, 200) + "..."
      );

      let jsonText = response.text.trim();

      // Check if response is wrapped in markdown code blocks
      if (jsonText.startsWith("```json")) {
        const jsonMatch = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          jsonText = jsonMatch[1].trim();
        }
      } else if (jsonText.startsWith("```")) {
        const codeMatch = jsonText.match(/```\s*([\s\S]*?)\s*```/);
        if (codeMatch) {
          jsonText = codeMatch[1].trim();
        }
      }

      // Parse the extracted JSON
      const generatedEmail = JSON.parse(jsonText) as GeneratedEmail;

      console.log("✅ Claude email generation completed successfully");
      return {
        success: true,
        email: generatedEmail,
      };
    } catch (error) {
      console.error("❌ Claude email generation failed:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  // Builds comprehensive prompts for Claude email generation including task context,
  // contact information, and Squib business details for AI-powered email creation.
  private buildEmailGenerationPrompt(request: EmailGenerationRequest): string {
    const { taskData, additionalContext } = request;

    const taskTypeContext = this.getTaskTypeContext(
      taskData.title,
      taskData.notes
    );

    return `You are an expert email copywriter helping to create professional conversational emails for sales follow-ups and task-related communications.

TASK CONTEXT:
- Task Title: ${taskData.title}
- Task Notes: ${taskData.notes}
- Meeting Context: ${taskData.meetingTitle}
- Contact Emails: ${taskData.contactEmails.join(", ")}
- Due Date: ${new Date(taskData.reminderTimestamp).toLocaleDateString()}
${additionalContext ? `- Additional Context: ${additionalContext}` : ""}

TASK TYPE ANALYSIS:
${taskTypeContext}

INSTRUCTIONS:
1. Analyze the task data and context to understand the purpose and urgency
2. Generate a professional conversational email that would help fast-track the completion of this task
3. The email should be actionable, clear, and appropriate
4. Be conversational and friendly, but not too casual. Short and concise when possible.
5. If contact emails are provided, personalize appropriately
6. Make the email ready to send with minimal editing required

EMAIL REQUIREMENTS:
- Subject line should be compelling and clear (max 60 characters)
- Body should be concise but complete (2-6 sentences)
- Include a clear call-to-action if needed
- Professional tone appropriate for business communication
- Consider the meeting context if provided

TONE GUIDELINES:
- High priority: More urgent and direct tone
- Medium priority: Professional and friendly tone  
- Low priority: Casual and informational tone

Some context that may help with a bunch of questions:

Squib is an AI platform that builds social media agents (called "Personas") for founders and brands. These agents post, comment, and engage on your behalf - trained on your voice, business goals, and ideal customer persona (ICP). They're currently live on Twitter (X), with support for LinkedIn and Instagram coming soon.

The onboarding process includes:
- Collecting competitor lists, hashtags, and example posts
- Reviewing the customer's tone and messaging preferences
- Voice tuning with an in-house AI engineer
- Building a fully autonomous agent that scrolls, reads, and engages intelligently - not randomly

Agents are trained to:
- Identify posts and people relevant to your ICP
- Add thoughtful replies and comments
- Post regularly in your tone and style
- Help drive conversations and generate leads

The typical build time is 30 days, though some agents go live in as little as 2 weeks. After that, the agent runs continuously with Slack support, approval workflows, and access to analytics. We offer a simple monthly recurring subscription that is $500 per month.


Return ONLY valid JSON in this exact format (no markdown, no code blocks, no extra text):
{
  "subject": "Clear, compelling subject line here",
  "body": "Complete email body with proper formatting, personalization, and call-to-action",
  "tone": "professional",
  "estimatedSendTime": "optimal time suggestion (e.g., 'Tuesday morning' or 'End of business day')"
}

Important: 
- Ensure the email body includes proper salutation and closing
- Use \\n for line breaks in the body text
- Make the email sound natural and human-written
- Include specific details from the task context
- Provide a clear next step or call-to-action
`;
  }

  // Analyzes task titles and notes to provide contextual guidance for Claude email generation,
  // categorizing task types for appropriate email tone and content.
  private getTaskTypeContext(title: string, notes: string): string {
    const titleLower = title.toLowerCase();
    const notesLower = notes.toLowerCase();

    if (titleLower.includes("follow") || titleLower.includes("follow-up")) {
      return "This appears to be a follow-up task. The email should reference previous conversation/meeting and maintain momentum.";
    }

    if (titleLower.includes("demo") || notesLower.includes("demo")) {
      return "This appears to be demo-related. The email should focus on scheduling or following up on a product demonstration.";
    }

    if (titleLower.includes("proposal") || notesLower.includes("proposal")) {
      return "This appears to be proposal-related. The email should focus on pricing, solutions, or formal business proposals.";
    }

    if (titleLower.includes("contract") || notesLower.includes("contract")) {
      return "This appears to be contract-related. The email should focus on legal documents, terms, or agreements.";
    }

    if (titleLower.includes("check") || titleLower.includes("touch base")) {
      return "This appears to be a check-in task. The email should be friendly and maintain the relationship without being too sales-focused.";
    }

    return "This appears to be a general business task. The email should be professional and action-oriented based on the specific context provided.";
  }
}

export default EmailGeneratorService;
