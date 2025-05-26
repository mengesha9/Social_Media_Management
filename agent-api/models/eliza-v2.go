package models

type ElizaEndpoint string

const (
	Status      ElizaEndpoint = "http://eliza-v2:3000/api/agents/agent-status"
	CreateAgent ElizaEndpoint = "http://eliza-v2:3000/api/agents"
	DeleteAgent ElizaEndpoint = "http://eliza-v2:3000/api/agents/"
	UpdateAgent ElizaEndpoint = "http://eliza-v2:3000/api/agents/"
	Start       ElizaEndpoint = "http://eliza-v2:3000/api/agents/"
	Stop        ElizaEndpoint = "http://eliza-v2:3000/api/agents/"
)

type ElizaV2Settings struct {
	UserID                 string `json:"USER_ID"`
	Model                  string `json:"model"`
	OpenAIKey              string `json:"OPENAI_API_KEY"`
	TwitterUsername        string `json:"TWITTER_USERNAME"`
	TwitterPassword        string `json:"TWITTER_PASSWORD"`
	TwitterEmail           string `json:"TWITTER_EMAIL"`
	PostBehavior           string `json:"POST_BEHAVIOR"`
	QuoteBehavior          string `json:"QUOTE_BEHAVIOR"`
	LikeBehavior           string `json:"LIKE_BEHAVIOR"`
	RepostBehavior         string `json:"REPOST_BEHAVIOR"`
	ReplyBehavior          string `json:"REPLY_BEHAVIOR"`
	PostIntervalMin        int    `json:"TWITTER_POST_INTERVAL_MIN"`
	PostIntervalMax        int    `json:"TWITTER_POST_INTERVAL_MAX"`
	DryRun                 bool   `json:"TWITTER_DRY_RUN"`
	InstrumentationEnabled bool   `json:"INSTRUMENTATION_ENABLED"`
}

type MessageContent struct {
	Text string `json:"text"`
}

type Message struct {
	Name    string         `json:"name"`
	Content MessageContent `json:"content"`
}

type ElizaV2Style struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
}

type ElizaV2RawCharacterFile struct {
	System          *string      `json:"system,omitempty"`
	Bio             []string     `json:"bio"`
	Lore            []string     `json:"lore"`
	PostExamples    []string     `json:"postExamples"`
	Adjectives      []string     `json:"adjectives"`
	Knowledge       []string     `json:"knowledge"`
	Topics          []string     `json:"topics"`
	MessageExamples [][]Message  `json:"messageExamples"`
	Style           ElizaV2Style `json:"style"`
}

type ElizaV2Character struct {
	ID       *string         `json:"id,omitempty"`
	Name     string          `json:"name"`
	Settings ElizaV2Settings `json:"settings"`
	Plugins  []string        `json:"plugins"`

	System          *string      `json:"system,omitempty"`
	Bio             []string     `json:"bio"`
	Lore            []string     `json:"lore"`
	PostExamples    []string     `json:"postExamples"`
	Adjectives      []string     `json:"adjectives"`
	Knowledge       []string     `json:"knowledge"`
	Topics          []string     `json:"topics"`
	MessageExamples [][]Message  `json:"messageExamples"`
	Style           ElizaV2Style `json:"style"`
}

type ElizaV2CreationResponse struct {
	Success bool `json:"success"`
	Data    struct {
		ID        string           `json:"id"`
		Character ElizaV2Character `json:"character"`
	} `json:"data,omitempty"`
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
		Details string `json:"details"`
	} `json:"error,omitempty"`
}

type ElizaV2BasicResponse struct {
	Success bool `json:"success"`
	Error   struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error,omitempty"`
	Data map[string]interface{} `json:"data,omitempty"`
}
