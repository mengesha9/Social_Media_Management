import {
  actionClassificationsTable,
  actionsTable,
  agencyBucketsTable,
  agentLogsTable,
  agentSettingsTable,
  agentsTable,
  agentUserLogsTable,
  bucketToUsersTable,
  charactersTable,
  credentialsTable,
  documentUploadsTable,
  imageUploadsTable,
  InferSelectModel,
  videoUploadsTable,
} from "@squib/db"

type RawAgentInfo = InferSelectModel<typeof agentsTable>

export type BaseAgentInfo = Omit<RawAgentInfo, "settings" | "credentials" | "logs">

export interface AgentInfoParams {
  withActions?: boolean
  withSettings?: boolean
  withCredentials?: boolean
  withLogs?: boolean
  withIsDraft?: boolean
  withCharacter?: boolean
  withImages?: boolean
  withDocuments?: boolean
  withVideos?: boolean
  withBucket?: boolean
}

export type AgentInfo<T extends AgentInfoParams = {}> = BaseAgentInfo &
  (T extends { withActions: true } ? { actions: InferSelectModel<typeof actionsTable>[] } : {}) &
  (T extends { withSettings: true }
    ? { settings: InferSelectModel<typeof agentSettingsTable> | null }
    : {}) &
  (T extends { withCredentials: true }
    ? { credentials: InferSelectModel<typeof credentialsTable> | null }
    : {}) &
  (T extends { withLogs: true } ? { logs: InferSelectModel<typeof agentLogsTable>[] } : {}) &
  (T extends { withIsDraft: true } ? { isDraft: boolean } : {}) &
  (T extends { withCharacter: true }
    ? { character: InferSelectModel<typeof charactersTable> | null }
    : {}) &
  (T extends { withImages: true } ? { images: InferSelectModel<typeof imageUploadsTable>[] } : {}) &
  (T extends { withDocuments: true }
    ? { documents: InferSelectModel<typeof documentUploadsTable>[] }
    : {}) &
  (T extends { withVideos: true } ? { videos: InferSelectModel<typeof videoUploadsTable>[] } : {}) &
  (T extends { withBucket: true }
    ? {
        agencyBucket:
          | (InferSelectModel<typeof agencyBucketsTable> & {
              users: InferSelectModel<typeof bucketToUsersTable>[]
            })
          | null
      }
    : {})

export type ActionInfo = InferSelectModel<typeof actionsTable> & {
  classification?: InferSelectModel<typeof actionClassificationsTable> | null
  isNew?: boolean
  flaggedByUser?: {
    id: string
    fullName: string
    email: string
  } | null
}

export type AgentErrorInfo = InferSelectModel<typeof agentUserLogsTable>

// dumped from eliza
export type Tweet = {
  bookmarkCount?: number
  conversationId?: string
  hashtags: string[]
  html?: string
  id?: string
  inReplyToStatus?: Tweet
  inReplyToStatusId?: string
  isQuoted?: boolean
  isPin?: boolean
  isReply?: boolean
  isRetweet?: boolean
  isSelfThread?: boolean
  likes?: number
  name?: string
  mentions: {
    id: string
    username?: string
    name?: string
  }[]
  permanentUrl?: string
  photos: {
    id: string
    url: string
    alt_text: string | undefined
  }[]
  place?: {
    id?: string
    place_type?: string
    name?: string
    full_name?: string
    country_code?: string
    country?: string
    bounding_box?: {
      type?: string
      coordinates?: number[][][]
    }
  }
  quotedStatus?: Tweet
  quotedStatusId?: string
  replies?: number
  retweets?: number
  retweetedStatus?: Tweet
  retweetedStatusId?: string
  text?: string
  thread: Tweet[]
  timeParsed?: Date
  timestamp?: number
  urls: string[]
  userId?: string
  username?: string
  videos: {
    id: string
    preview: string
    url?: string
  }[]
  views?: number
  sensitiveContent?: boolean
  poll?: {
    id: string
    options: {
      position: number
      label: string
      votes: number
    }[]
    duration_minutes?: number
    end_datetime?: string
    voting_status?: string
  } | null
}
