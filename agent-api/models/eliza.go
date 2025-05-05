package models

type ElizaCharacter struct {
	ID                    *string            `json:"id,omitempty"`
	UserID                *string            `json:"userId,omitempty"`
	Name                  string             `json:"name"`
	System                *string            `json:"system,omitempty"`
	ModelProvider         ModelProvider      `json:"modelProvider"`
	ModelEndpointOverride *string            `json:"modelEndpointOverride,omitempty"`
	Templates             *map[string]string `json:"templates,omitempty"`
	Bio                   []string           `json:"bio"`
	Lore                  []string           `json:"lore"`
	MessageExamples       [][]MessageExample `json:"messageExamples"`
	PostExamples          []string           `json:"postExamples"`
	Topics                []string           `json:"topics"`
	Adjectives            []string           `json:"adjectives"`
	Knowledge             []string           `json:"knowledge"`
	Plugins               []StringPluginPair `json:"plugins"`
	Clients               []Client           `json:"clients"`
	Settings              *Settings          `json:"settings,omitempty"`
	ClientConfig          *ClientConfig      `json:"clientConfig,omitempty"`
	Style                 Style              `json:"style"`
	TwitterProfile        *TwitterProfile    `json:"twitterProfile,omitempty"`
	Nft                   *Nft               `json:"nft,omitempty"`
	BehaviorLimits        *BehaviorLimits    `json:"behaviorLimits,omitempty"`
}

type ModelProvider = string

var (
	TOGETHER ModelProvider = "together"
)

type Client = string

var (
	TWITTER Client = "twitter"
)

type Model = string

type Plugin struct {
	Name        string        `json:"name"`
	Description string        `json:"description"`
	Actions     []interface{} `json:"actions"`
	Providers   []interface{} `json:"providers"`
	Evaluators  []interface{} `json:"evaluators"`
	Services    []interface{} `json:"services"`
	Clients     []interface{} `json:"clients"`
}

type StringPluginPair struct {
	Key   string
	Value Plugin
}

type VoiceSettings struct {
	Model *string `json:"model,omitempty"`
	Url   *string `json:"url,omitempty"`
}

type Nft struct {
	Prompt *string `json:"prompt,omitempty"`
}

type Settings struct {
	Secrets                  *map[string]string `json:"secrets,omitempty"`
	Voice                    *VoiceSettings     `json:"voice,omitempty"`
	Model                    *string            `json:"model,omitempty"`
	EmbeddingModel           *string            `json:"embeddingModel,omitempty"`
	TWITTER_DRY_RUN          *string            `json:"TWITTER_DRY_RUN,omitempty"`
	TWITTER_USERNAME         *string            `json:"TWITTER_USERNAME,omitempty"`
	TWITTER_PASSWORD         *string            `json:"TWITTER_PASSWORD,omitempty"`
	TWITTER_EMAIL            *string            `json:"TWITTER_EMAIL,omitempty"`
	TWITTER_COOKIES          *string            `json:"TWITTER_COOKIES,omitempty"`
	MAX_TWEET_LENGTH         *string            `json:"MAX_TWEET_LENGTH,omitempty"`
	POST_INTERVAL_MIN        *string            `json:"POST_INTERVAL_MIN,omitempty"`
	POST_INTERVAL_MAX        *string            `json:"POST_INTERVAL_MAX,omitempty"`
	REPLY_INTERVAL_MIN       *string            `json:"REPLY_INTERVAL_MIN,omitempty"`
	REPLY_INTERVAL_MAX       *string            `json:"REPLY_INTERVAL_MAX,omitempty"`
	REPOST_INTERVAL_MIN      *string            `json:"REPOST_INTERVAL_MIN,omitempty"`
	REPOST_INTERVAL_MAX      *string            `json:"REPOST_INTERVAL_MAX,omitempty"`
	LIKE_INTERVAL_MIN        *string            `json:"LIKE_INTERVAL_MIN,omitempty"`
	LIKE_INTERVAL_MAX        *string            `json:"LIKE_INTERVAL_MAX,omitempty"`
	REQUIRES_POST_APPROVAL   *bool              `json:"REQUIRES_POST_APPROVAL,omitempty"`
	REQUIRES_REPLY_APPROVAL  *bool              `json:"REQUIRES_REPLY_APPROVAL,omitempty"`
	REQUIRES_REPOST_APPROVAL *bool              `json:"REQUIRES_REPOST_APPROVAL,omitempty"`
	REQUIRES_LIKE_APPROVAL   *bool              `json:"REQUIRES_LIKE_APPROVAL,omitempty"`
}

type DiscordConfig struct{}

type TelegramConfig struct{}

type TwitterConfig struct{}

type ClientConfig struct {
	Discord  *DiscordConfig  `json:"discord,omitempty"`
	Telegram *TelegramConfig `json:"telegram,omitempty"`
	Twitter  *TwitterConfig  `json:"twitter,omitempty"`
}

type Style struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
}

type TwitterProfile struct {
	Username   string   `json:"username"`
	ScreenName string   `json:"screenName"`
	Bio        string   `json:"bio"`
	Nicknames  []string `json:"nicknames"`
}
