import { BasePrompt, FirefliesData } from "./base-prompt";
import { GeneralPrompt } from "./general-prompt";
import { DemoPrompt } from "./demo-prompt";

export class PromptFactory {
  static getPrompt(data: FirefliesData): BasePrompt {
    const title = data.transcript.title.toLowerCase();

    // Check if this is a demo meeting
    if (title.includes("demo")) {
      console.log(
        "🎯 Detected Demo meeting from title, using specialized Demo prompt"
      );
      return new DemoPrompt();
    }

    // Add more specialized prompts here as needed
    // if (title.includes('discovery')) {
    //   return new DiscoveryPrompt();
    // }

    // Default to general prompt
    console.log("📝 Using general prompt for meeting analysis");
    return new GeneralPrompt();
  }

  static isInternalMeeting(data: FirefliesData): boolean {
    const internalDomains = ["@heysquib.com", "@squiblabs.ai"];
    const title = data.transcript.title.toLowerCase();

    // Check if title contains internal keywords
    if (
      title.includes("internal") ||
      title.includes("standup")
    ) {
      return true;
    }

    // Check if all participants are from internal domains
    const emails = new Set<string>();

    if (data.transcript.host_email) {
      emails.add(data.transcript.host_email.toLowerCase());
    }
    if (data.transcript.organizer_email) {
      emails.add(data.transcript.organizer_email.toLowerCase());
    }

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

    // If all emails are internal, it's an internal meeting
    const emailArray = Array.from(emails);
    if (emailArray.length > 0) {
      const allInternal = emailArray.every((email) =>
        internalDomains.some((domain) => email.endsWith(domain))
      );

      if (allInternal) {
        console.log(
          "🏢 Detected internal meeting based on participant domains"
        );
        return true;
      }
    }

    return false;
  }
}
