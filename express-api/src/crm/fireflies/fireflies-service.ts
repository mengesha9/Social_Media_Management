import { FirefliesData } from "../prompts/basePrompt";

export interface FirefliesWebhookPayload {
  meetingId: string;
  eventType: string;
  clientReferenceId?: string;
  data?: any;
}

export class FirefliesGraphQLService {
  private apiUrl = "https://api.fireflies.ai/graphql";
  private apiKey: string;

  constructor() {
    const apiKey = process.env.FIREFLIES_API_KEY;
    if (!apiKey) {
      throw new Error("FIREFLIES_API_KEY environment variable is required");
    }
    this.apiKey = apiKey;
  }

  // Fetches complete meeting data from Fireflies GraphQL API using meeting ID, retrieving transcript,
  // participants, and summary information.
  async fetchMeetingData(meetingId: string): Promise<FirefliesData | null> {
    try {
      console.log(`🔍 Fetching meeting data for ID: ${meetingId}`);

      const query = `
        query GetTranscript($transcriptId: String!) {
          transcript(id: $transcriptId) {
            id
            title
            date
            duration
            transcript_url
            host_email
            organizer_email
            meeting_link
            participants
            summary {
              short_overview
              bullet_gist
              gist
            }
            sentences {
              index
              speaker_name
              speaker_id
              text
              raw_text
              start_time
              end_time
            }
          }
        }
      `;

      const variables = {
        transcriptId: meetingId,
      };

      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          query,
          variables,
        }),
      });

      if (!response.ok) {
        console.error(
          `❌ Fireflies API request failed: ${response.status} ${response.statusText}`
        );
        return null;
      }

      const result = await response.json();

      if (result.errors) {
        console.error("❌ Fireflies GraphQL errors:", result.errors);
        return null;
      }

      if (!result.data?.transcript) {
        console.warn("⚠️ No transcript data found for meeting ID:", meetingId);
        return null;
      }

      const transcript = result.data.transcript;

      // Transform to our expected FirefliesData format
      const firefliesData: FirefliesData = {
        transcript: {
          id: transcript.id,
          title: transcript.title || "Meeting",
          date: transcript.date || Date.now(),
          duration: transcript.duration || 0,
          transcript_url: transcript.transcript_url || "",
          host_email: transcript.host_email || "",
          organizer_email: transcript.organizer_email || "",
          meeting_link: transcript.meeting_link || "",
          participants: Array.isArray(transcript.participants)
            ? transcript.participants
            : [],
          summary: {
            short_overview: transcript.summary?.short_overview || null,
            bullet_gist: transcript.summary?.bullet_gist || "",
            gist: transcript.summary?.gist || "",
          },
          sentences: Array.isArray(transcript.sentences)
            ? transcript.sentences.map((sentence: any) => ({
                index: sentence.index || 0,
                speaker_name: sentence.speaker_name || "",
                speaker_id: sentence.speaker_id || "",
                text: sentence.text || "",
                raw_text: sentence.raw_text || "",
                start_time: sentence.start_time || 0,
                end_time: sentence.end_time || 0,
              }))
            : [],
        },
      };

      return firefliesData;
    } catch (error) {
      console.error("❌ Error fetching meeting data from Fireflies:", error);
      return null;
    }
  }

  // Processes webhook notification by fetching full meeting data for transcription completed events,
  // returning complete meeting information or null for other events.
  async processWebhookNotification(
    webhookPayload: FirefliesWebhookPayload
  ): Promise<FirefliesData | null> {
    console.log("📋 Processing Fireflies webhook notification");
    console.log("Meeting ID:", webhookPayload.meetingId);
    console.log("Event Type:", webhookPayload.eventType);

    // Only process transcription completed events
    if (webhookPayload.eventType !== "Transcription completed") {
      console.log(
        "⏭️ Skipping non-transcription event:",
        webhookPayload.eventType
      );
      return null;
    }

    // Check if we already have full data in the webhook
    if (webhookPayload.data?.transcript) {
      return webhookPayload.data as FirefliesData;
    }

    // Fetch full meeting data using GraphQL API
    console.log("🔄 Webhook notification only - fetching full data from API");
    return await this.fetchMeetingData(webhookPayload.meetingId);
  }
}
