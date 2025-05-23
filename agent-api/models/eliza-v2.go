package models

type ElizaV2Settings struct {
	UserID          string `json:"USER_ID"`
	Model           string `json:"model"`
	TwitterUsername string `json:"TWITTER_USERNAME"`
	TwitterPassword string `json:"TWITTER_PASSWORD"`
	TwitterEmail    string `json:"TWITTER_EMAIL"`
	PostBehavior    string `json:"POST_BEHAVIOR"`
	LikeBehavior    string `json:"LIKE_BEHAVIOR"`
	RepostBehavior  string `json:"REPOST_BEHAVIOR"`
	ReplyBehavior   string `json:"REPLY_BEHAVIOR"`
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
