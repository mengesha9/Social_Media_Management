import { db, eq, and, gte, lte, count } from "@squib/db";
import {
  firefliesUsersTable,
  userConversationsDailyTable,
  teamAnalyticsDailyTable,
  meetingsTable,
} from "@squib/db";
import https from "https";
import url from "url";
import logger from "@squib/logger";

export interface FirefliesUser {
  id: string;
  email: string;
  name: string;
  num_transcripts: number;
  minutes_consumed: number;
}

export interface FirefliesAnalytics {
  date: string;
  user_id: string;
  talk_listen_ratio?: number;
  talk_listen_pct?: number;
  user_filler_words?: number;
  user_filler_words_diff_pct?: number;
  user_words_per_minute?: number;
  user_questions?: number;
  user_questions_diff_pct?: number;
  user_monologues_count?: number;
  user_longest_monologue_sec?: number;
  total_speak_duration?: number;
  total_silence_duration?: number;
  sentiment_positive?: number;
  sentiment_neutral?: number;
  sentiment_negative?: number;
}

export interface FirefliesTranscript {
  id: string;
  title: string;
  date: number;
  duration: number;
  transcript_url: string;
  host_email: string;
  organizer_email: string;
  meeting_link: string;
  participants: string[];
  user?: {
    user_id: string;
  };
}

export interface FirefliesSyncResult {
  success: boolean;
  usersProcessed: number;
  analyticsProcessed: number;
  meetingsProcessed: number;
  teamAnalyticsProcessed: number;
  errors: string[];
  startTime: Date;
  endTime: Date;
}

export class FirefliesAnalyticsService {
  private apiUrl = "https://api.fireflies.ai/graphql";
  private apiKey: string;

  constructor() {
    const apiKey = process.env.FIREFLIES_API_KEY;
    if (!apiKey) {
      throw new Error("FIREFLIES_API_KEY environment variable is required");
    }

    // Clean the API key to remove any problematic characters - testing. Will remove later when I clean up the code. A lot to do rn
    this.apiKey = apiKey.trim().replace(/[^\x20-\x7E]/g, "");

    // Check for problematic characters in API key - same here
    for (let i = 0; i < this.apiKey.length; i++) {
      const charCode = this.apiKey.charCodeAt(i);
      if (charCode > 127) {
        logger.warn(
          `⚠️ Non-ASCII character in API key at position ${i}: code ${charCode}`
        );
      }
    }
  }

  // Fetches all users from Fireflies API with their consumption metrics, returning user data including
  // transcript counts and minutes consumed.
  async fetchUsers(): Promise<FirefliesUser[]> {
    const query = `
      query GetUsers {
        users {
          user_id
          email
          name
          num_transcripts
          minutes_consumed
          is_admin
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query);

      if (!response.data?.users) {
        logger.warn("⚠️ No users data found in Fireflies response");
        return [];
      }

      return response.data.users.map((user: any) => ({
        id: user.user_id,
        email: user.email,
        name: user.name,
        num_transcripts: user.num_transcripts,
        minutes_consumed: user.minutes_consumed,
      }));
    } catch (error) {
      logger.error("❌ Error fetching users from Fireflies:", error);
      throw error;
    }
  }

  // Fetches analytics data from transcripts within a date range, extracting speaker metrics and sentiment analysis for local storage.
  async fetchAnalytics(
    startDate: string,
    endDate: string
  ): Promise<FirefliesAnalytics[]> {
    const query = `
      query GetTranscriptsWithAnalytics($fromDate: DateTime!, $toDate: DateTime!) {
        transcripts(fromDate: $fromDate, toDate: $toDate, limit: 50) {
          id
          date
          user {
            user_id
          }
          analytics {
            sentiments {
              positive_pct
              neutral_pct
              negative_pct
            }
            speakers {
              speaker_id
              name
              duration
              word_count
              longest_monologue
              monologues_count
              filler_words
              questions
              duration_pct
              words_per_minute
            }
          }
        }
      }
    `;

    const variables = {
      fromDate: startDate + "T00:00:00.000Z",
      toDate: endDate + "T23:59:59.999Z",
    };

    try {
      const response = await this.makeGraphQLRequest(query, variables);

      if (!response.data?.transcripts) {
        logger.warn("⚠️ No transcripts data found in Fireflies response");
        return [];
      }

      // Process transcripts and extract analytics data
      const analyticsData: FirefliesAnalytics[] = [];

      response.data.transcripts.forEach((transcript: any) => {
        if (!transcript.analytics?.speakers || !transcript.user) return;

        const dateStr = new Date(transcript.date).toISOString().split("T")[0];

        transcript.analytics.speakers.forEach((speaker: any) => {
          analyticsData.push({
            date: dateStr,
            user_id: transcript.user.user_id,
            talk_listen_ratio: speaker.duration_pct
              ? speaker.duration_pct / 100
              : undefined,
            talk_listen_pct: speaker.duration_pct,
            user_filler_words: speaker.filler_words,
            user_words_per_minute: speaker.words_per_minute,
            user_questions: speaker.questions,
            user_monologues_count: speaker.monologues_count,
            user_longest_monologue_sec: speaker.longest_monologue,
            total_speak_duration: speaker.duration,
            sentiment_positive: transcript.analytics.sentiments?.positive_pct,
            sentiment_neutral: transcript.analytics.sentiments?.neutral_pct,
            sentiment_negative: transcript.analytics.sentiments?.negative_pct,
          });
        });
      });

      return analyticsData;
    } catch (error) {
      logger.error("❌ Error fetching analytics from Fireflies:", error);
      throw error;
    }
  }

  // Fetches meeting transcripts from Fireflies API with optional date filtering and limits,
  // returning transcript metadata and user associations.
  async fetchTranscripts(
    limit: number = 50,
    fromDate?: string,
    toDate?: string
  ): Promise<FirefliesTranscript[]> {
    const query = `
      query GetTranscripts($limit: Int!, $fromDate: DateTime, $toDate: DateTime) {
        transcripts(limit: $limit, fromDate: $fromDate, toDate: $toDate) {
          id
          title
          date
          duration
          transcript_url
          host_email
          organizer_email
          meeting_link
          participants
          user {
            user_id
          }
        }
      }
    `;

    const variables: any = { limit };
    if (fromDate) variables.fromDate = fromDate + "T00:00:00.000Z";
    if (toDate) variables.toDate = toDate + "T23:59:59.999Z";

    try {
      const response = await this.makeGraphQLRequest(query, variables);

      if (!response.data?.transcripts) {
        logger.warn("⚠️ No transcripts data found in Fireflies response");
        return [];
      }

      return response.data.transcripts.map((transcript: any) => ({
        id: transcript.id,
        title: transcript.title,
        date: transcript.date,
        duration: transcript.duration,
        transcript_url: transcript.transcript_url,
        host_email: transcript.host_email,
        organizer_email: transcript.organizer_email,
        meeting_link: transcript.meeting_link,
        participants: transcript.participants || [],
      }));
    } catch (error) {
      logger.error("❌ Error fetching transcripts from Fireflies:", error);
      throw error;
    }
  }

  // Synchronizes all Fireflies data including users, analytics, meetings, and team metrics
  // for a specified time period, returning comprehensive sync results.
  async syncAllData(daysBack: number = 1): Promise<FirefliesSyncResult> {
    const startTime = new Date();
    const result: FirefliesSyncResult = {
      success: false,
      usersProcessed: 0,
      analyticsProcessed: 0,
      meetingsProcessed: 0,
      teamAnalyticsProcessed: 0,
      errors: [],
      startTime,
      endTime: new Date(),
    };

    try {
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - daysBack);

      const startDateStr = startDate.toISOString().split("T")[0];
      const endDateStr = endDate.toISOString().split("T")[0];

      // 1. Sync Users
      try {
        const users = await this.fetchUsers();
        result.usersProcessed = await this.syncUsers(users);
      } catch (error) {
        const errorMsg = `Failed to sync users: ${error instanceof Error ? error.message : "Unknown error"}`;
        result.errors.push(errorMsg);
        logger.error("❌", errorMsg);
      }

      // 2. Sync Analytics
      try {
        const analytics = await this.fetchAnalytics(startDateStr, endDateStr);
        result.analyticsProcessed = await this.syncAnalytics(analytics);
      } catch (error) {
        const errorMsg = `Failed to sync analytics: ${error instanceof Error ? error.message : "Unknown error"}`;
        result.errors.push(errorMsg);
        logger.error("❌", errorMsg);
      }

      // 3. Sync Meetings/Transcripts
      try {
        result.meetingsProcessed = await this.syncMeetings(daysBack);
      } catch (error) {
        const errorMsg = `Failed to sync meetings: ${error instanceof Error ? error.message : "Unknown error"}`;
        result.errors.push(errorMsg);
        logger.error("❌", errorMsg);
      }

      // 4. Calculate and sync team analytics
      try {
        result.teamAnalyticsProcessed = await this.calculateTeamAnalytics(
          startDateStr,
          endDateStr
        );
      } catch (error) {
        const errorMsg = `Failed to calculate team analytics: ${error instanceof Error ? error.message : "Unknown error"}`;
        result.errors.push(errorMsg);
        logger.error("❌", errorMsg);
      }

      // Consider sync successful if we have any data processed and not all operations failed
      const totalProcessed =
        result.usersProcessed +
        result.analyticsProcessed +
        result.meetingsProcessed +
        result.teamAnalyticsProcessed;
      const totalOperations = 4;
      const successfulOperations = totalOperations - result.errors.length;

      result.success = successfulOperations > 0 && totalProcessed > 0;
      result.endTime = new Date();

      const duration =
        (result.endTime.getTime() - result.startTime.getTime()) / 1000;

      if (result.errors.length > 0) {
        logger.info(
          `⚠️ Sync completed with ${result.errors.length} errors (${successfulOperations}/${totalOperations} operations succeeded, duration: ${duration}s)`
        );
        result.errors.forEach((error) => logger.info(`   - ${error}`));
      }

      return result;
    } catch (error) {
      const errorMsg = `Critical error during sync: ${error instanceof Error ? error.message : "Unknown error"}`;
      result.errors.push(errorMsg);
      result.endTime = new Date();
      logger.error("💥", errorMsg);
      return result;
    }
  }

  // Syncs user data to local database, upserting user records with current metrics and returning count of processed users.
  private async syncUsers(users: FirefliesUser[]): Promise<number> {
    let processed = 0;

    for (const user of users) {
      try {
        await db
          .insert(firefliesUsersTable)
          .values({
            userId: user.id,
            email: user.email,
            name: user.name,
            numTranscripts: user.num_transcripts,
            minutesConsumed: Math.round(user.minutes_consumed), // Round to integer
            isAdmin: false, // Default to false, can be updated manually
          })
          .onConflictDoUpdate({
            target: firefliesUsersTable.userId,
            set: {
              email: user.email,
              name: user.name,
              numTranscripts: user.num_transcripts,
              minutesConsumed: Math.round(user.minutes_consumed), // Round to integer
              updatedAt: new Date(),
            },
          });

        processed++;
      } catch (error) {
        logger.error(`❌ Error syncing user ${user.id}:`, error);
      }
    }

    return processed;
  }

  // Syncs analytics data to local database with conflict resolution, aggregating and storing user conversation metrics by date.
  private async syncAnalytics(
    analytics: FirefliesAnalytics[]
  ): Promise<number> {
    let processed = 0;

    for (const record of analytics) {
      try {
        // Check if user exists in our fireflies_users table
        const existingUser = await db
          .select()
          .from(firefliesUsersTable)
          .where(eq(firefliesUsersTable.userId, record.user_id))
          .limit(1);

        if (existingUser.length === 0) {
          logger.warn(
            `⚠️ Skipping analytics for non-existent user ${record.user_id} on ${record.date}`
          );
          continue;
        }

        await db
          .insert(userConversationsDailyTable)
          .values({
            userId: record.user_id,
            date: record.date,
            talkListenRatio: record.talk_listen_ratio,
            talkListenPct: record.talk_listen_pct,
            userFillerWords: record.user_filler_words,
            userFillerWordsDiffPct: record.user_filler_words_diff_pct,
            userWordsPerMinute: record.user_words_per_minute,
            userQuestions: record.user_questions,
            userQuestionsDiffPct: record.user_questions_diff_pct,
            userMonologuesCount: record.user_monologues_count,
            userLongestMonologueSec: record.user_longest_monologue_sec,
            totalSpeakDuration: record.total_speak_duration,
            totalSilenceDuration: record.total_silence_duration,
          })
          .onConflictDoUpdate({
            target: [
              userConversationsDailyTable.userId,
              userConversationsDailyTable.date,
            ],
            set: {
              talkListenRatio: record.talk_listen_ratio,
              talkListenPct: record.talk_listen_pct,
              userFillerWords: record.user_filler_words,
              userFillerWordsDiffPct: record.user_filler_words_diff_pct,
              userWordsPerMinute: record.user_words_per_minute,
              userQuestions: record.user_questions,
              userQuestionsDiffPct: record.user_questions_diff_pct,
              userMonologuesCount: record.user_monologues_count,
              userLongestMonologueSec: record.user_longest_monologue_sec,
              totalSpeakDuration: record.total_speak_duration,
              totalSilenceDuration: record.total_silence_duration,
              updatedAt: new Date(),
            },
          });

        processed++;
      } catch (error) {
        logger.error(
          `❌ Error syncing analytics for user ${record.user_id} on ${record.date}:`,
          error
        );
      }
    }

    return processed;
  }

  // Syncs meeting data from Fireflies API to local database, fetching and storing meeting records for the specified time period.
  private async syncMeetings(daysBack: number): Promise<number> {
    let processed = 0;

    try {
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - daysBack);

      const startDateStr = startDate.toISOString().split("T")[0];
      const endDateStr = endDate.toISOString().split("T")[0];

      const transcripts = await this.fetchTranscripts(
        50,
        startDateStr,
        endDateStr
      );

      for (const transcript of transcripts) {
        try {
          // Convert date from milliseconds to Date object
          const transcriptDate = new Date(transcript.date);
          const dateStr = transcriptDate.toISOString().split("T")[0];

          // Check if user exists in our fireflies_users table
          let userId: string | null = null;
          if (transcript.user?.user_id) {
            const existingUser = await db
              .select()
              .from(firefliesUsersTable)
              .where(eq(firefliesUsersTable.userId, transcript.user.user_id))
              .limit(1);

            if (existingUser.length > 0) {
              userId = transcript.user.user_id;
            }
            // If user doesn't exist, userId remains null (external participant)
          }

          await db
            .insert(meetingsTable)
            .values({
              userId: userId, // Use actual user ID from transcript.user field
              meetingId: transcript.id,
              transcriptId: transcript.id,
              meetingTitle: transcript.title,
              meetingLink: transcript.meeting_link,
              transcriptUrl: transcript.transcript_url,
              duration: transcript.duration,
              date: dateStr,
              participantEmails: transcript.participants,
            })
            .onConflictDoUpdate({
              target: meetingsTable.meetingId,
              set: {
                meetingTitle: transcript.title,
                meetingLink: transcript.meeting_link,
                transcriptUrl: transcript.transcript_url,
                duration: transcript.duration,
                participantEmails: transcript.participants,
                updatedAt: new Date(),
              },
            });

          processed++;
        } catch (error) {
          logger.error(`❌ Error syncing meeting ${transcript.id}:`, error);
        }
      }
    } catch (error) {
      logger.error(`❌ Error fetching transcripts:`, error);
    }

    return processed;
  }

  // Calculates and stores team-wide analytics by aggregating individual user metrics, generating daily team performance summaries.
  private async calculateTeamAnalytics(
    startDate: string,
    endDate: string
  ): Promise<number> {
    let processed = 0;

    // Get all unique dates in the range
    const dates = await db
      .selectDistinct({ date: userConversationsDailyTable.date })
      .from(userConversationsDailyTable)
      .where(
        and(
          gte(userConversationsDailyTable.date, startDate),
          lte(userConversationsDailyTable.date, endDate)
        )
      );

    for (const { date } of dates) {
      try {
        // Get all user conversations for this date
        const conversations = await db
          .select()
          .from(userConversationsDailyTable)
          .where(eq(userConversationsDailyTable.date, date));

        if (conversations.length === 0) continue;

        // Get meetings count for this date
        const meetingsCountResult = await db
          .select({ count: count() })
          .from(meetingsTable)
          .where(eq(meetingsTable.date, date));

        const meetingsCount = meetingsCountResult[0]?.count || 0;

        // Calculate averages
        const validConversations = conversations.filter(
          (c) =>
            c.talkListenRatio !== null &&
            c.userFillerWords !== null &&
            c.userQuestions !== null &&
            c.userWordsPerMinute !== null
        );

        if (validConversations.length === 0) continue;

        const avgTalkListenRatio =
          validConversations.reduce(
            (sum, c) => sum + (c.talkListenRatio || 0),
            0
          ) / validConversations.length;
        const avgFillerWords =
          validConversations.reduce(
            (sum, c) => sum + (c.userFillerWords || 0),
            0
          ) / validConversations.length;
        const avgQuestions =
          validConversations.reduce(
            (sum, c) => sum + (c.userQuestions || 0),
            0
          ) / validConversations.length;
        const avgWordsPerMinute =
          validConversations.reduce(
            (sum, c) => sum + (c.userWordsPerMinute || 0),
            0
          ) / validConversations.length;
        const longestMonologue = Math.max(
          ...validConversations.map((c) => c.userLongestMonologueSec || 0)
        );

        // For sentiment, we'll use placeholder values since they're not in user conversations
        // In a real implementation, you'd calculate these from transcript sentiment data
        const avgSentimentPositive = 0.65; // Placeholder
        const avgSentimentNeutral = 0.25; // Placeholder
        const avgSentimentNegative = 0.1; // Placeholder

        await db
          .insert(teamAnalyticsDailyTable)
          .values({
            date,
            averageSentimentPositive: avgSentimentPositive,
            averageSentimentNeutral: avgSentimentNeutral,
            averageSentimentNegative: avgSentimentNegative,
            averageFillerWords: avgFillerWords,
            averageQuestions: avgQuestions,
            averageTalkListenRatio: avgTalkListenRatio,
            averageWordsPerMinute: avgWordsPerMinute,
            longestMonologueDurationSec: longestMonologue,
            totalMeetingsCount: meetingsCount,
            totalMeetingNotesCount: meetingsCount,
          })
          .onConflictDoUpdate({
            target: teamAnalyticsDailyTable.date,
            set: {
              averageSentimentPositive: avgSentimentPositive,
              averageSentimentNeutral: avgSentimentNeutral,
              averageSentimentNegative: avgSentimentNegative,
              averageFillerWords: avgFillerWords,
              averageQuestions: avgQuestions,
              averageTalkListenRatio: avgTalkListenRatio,
              averageWordsPerMinute: avgWordsPerMinute,
              longestMonologueDurationSec: longestMonologue,
              totalMeetingsCount: meetingsCount,
              totalMeetingNotesCount: meetingsCount,
              updatedAt: new Date(),
            },
          });

        processed++;
      } catch (error) {
        logger.error(
          `❌ Error calculating team analytics for ${date}:`,
          error
        );
      }
    }

    return processed;
  }

  // Makes GraphQL requests to Fireflies API with authentication and error handling, returning parsed response data.
  private async makeGraphQLRequest(
    query: string,
    variables?: any,
    retryCount: number = 0
  ): Promise<any> {
    const maxRetries = 3;
    const baseDelay = 1500; // 1.5 seconds

    // clean the query string to remove any problematic Unicode characters
    const cleanedQuery = query
      .replace(/[""]/g, '"') // Replace smart quotes with regular quotes
      .replace(/['']/g, "'") // Replace smart apostrophes with regular apostrophes
      .replace(/[^\x20-\x7E\s]/g, "") // Remove non-printable ASCII characters, keep spaces
      .trim(); // Remove leading/trailing whitespace

    const requestBody = {
      query: cleanedQuery,
      variables,
    };

    const requestBodyString = JSON.stringify(requestBody, null, 0);

    // additional cleaning to ensure no problematic characters
    const cleanRequestBody = requestBodyString
      .replace(/[""]/g, '"')
      .replace(/['']/g, "'");

    try {
      const response = await this.makeHttpRequest(cleanRequestBody);

      const responseText = await response.text();

      if (!response.ok) {
        const isRetryableError =
          response.status === 502 ||
          response.status === 522 ||
          response.status === 503 ||
          response.status === 504;

        if (isRetryableError && retryCount < maxRetries) {
          const delay = baseDelay * Math.pow(2, retryCount); // Exponential backoff
          logger.warn(
            `⚠️ Fireflies API error ${response.status}, retrying in ${delay}ms (attempt ${retryCount + 1}/${maxRetries})`
          );

          await new Promise((resolve) => setTimeout(resolve, delay));
          return this.makeGraphQLRequest(query, variables, retryCount + 1);
        }

        logger.error(
          `❌ Fireflies API error response: error code: ${response.status}`
        );
        throw new Error(
          `Fireflies API request failed: ${response.status} ${response.statusText} - error code: ${response.status}`
        );
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        logger.error(`❌ Failed to parse Fireflies response:`, responseText);
        throw new Error(
          `Invalid JSON response from Fireflies API: ${responseText}`
        );
      }

      if (result.errors) {
        logger.error(`❌ Fireflies GraphQL errors:`, result.errors);
        throw new Error(
          `Fireflies GraphQL errors: ${JSON.stringify(result.errors)}`
        );
      }

      return result;
    } catch (error) {
      // For network errors, also implement retry logic
      if (
        retryCount < maxRetries &&
        error instanceof Error &&
        (error.message.includes("fetch") ||
          error.message.includes("network") ||
          error.message.includes("timeout"))
      ) {
        const delay = baseDelay * Math.pow(2, retryCount);
        logger.warn(
          `⚠️ Network error connecting to Fireflies API, retrying in ${delay}ms (attempt ${retryCount + 1}/${maxRetries}): ${error.message}`
        );

        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.makeGraphQLRequest(query, variables, retryCount + 1);
      }

      throw error;
    }
  }

  // Makes HTTP requests with custom agent configuration for API communication, handling SSL and connection settings.
  private async makeHttpRequest(body: string): Promise<Response> {
    return new Promise((resolve, reject) => {
      const parsedUrl = url.parse(this.apiUrl);
      const postData = Buffer.from(body, "utf8");

      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: parsedUrl.path,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Length": postData.length,
        },
      };

      const req = https.request(options, (res: any) => {
        let data = "";

        res.on("data", (chunk: any) => {
          data += chunk;
        });

        res.on("end", () => {
          // Create a Response-like object
          const response = {
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            statusText: res.statusMessage,
            text: async () => data,
            json: async () => JSON.parse(data),
          } as Response;

          resolve(response);
        });
      });

      req.on("error", (error: any) => {
        reject(error);
      });

      // Write data to request body
      req.write(postData);
      req.end();
    });
  }
}
