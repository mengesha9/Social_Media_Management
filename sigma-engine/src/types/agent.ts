import {
  agentSettingsTable,
  agentsTable,
  charactersTable,
  credentialsTable,
  InferSelectModel,
  LinkedinAgentSettings,
  LinkedInCredentials,
  RedditAgentSettings,
  RedditCredentialsOAuth,
  TwitterAgentSettings,
  TwitterCredentials,
  userMetadataTable,
  usersTable,
} from "@squib/db"

export type FullAgent = InferSelectModel<typeof agentsTable> & {
  credentials: InferSelectModel<typeof credentialsTable>
  character: InferSelectModel<typeof charactersTable>
  settings: InferSelectModel<typeof agentSettingsTable>
  user: InferSelectModel<typeof usersTable> & {
    metadata: InferSelectModel<typeof userMetadataTable>
  }
}

export type FullLinkedinAgent = FullAgent & {
  credentials: InferSelectModel<typeof credentialsTable> & {
    data: LinkedInCredentials
  }
  settings: InferSelectModel<typeof agentSettingsTable> & {
    settings: LinkedinAgentSettings
  }
}

export type FullTwitterAgent = FullAgent & {
  credentials: InferSelectModel<typeof credentialsTable> & {
    data: TwitterCredentials
  }
  settings: InferSelectModel<typeof agentSettingsTable> & {
    settings: TwitterAgentSettings
  }
}

export type FullRedditAgent = FullAgent & {
  credentials: InferSelectModel<typeof credentialsTable> & {
    data: RedditCredentialsOAuth
  }
  settings: InferSelectModel<typeof agentSettingsTable> & {
    settings: RedditAgentSettings
  }
}
