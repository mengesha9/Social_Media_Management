package models

import "time"

type AgentData struct {
	BuildStep      int           `json:"buildStep"`
	AuthData       StepData      `json:"authData"`
	BackgroundData StepData      `json:"backgroundData"`
	ProfileData    StepData      `json:"profileData"`
	VoiceData      StepData      `json:"voiceData"`
	AdvanceData    StepData      `json:"advanceData"`
	Data           CharacterData `json:"data"`
	Mode           string        `json:"mode"`
}

type DirectAgentData struct {
	Adjectives      []string           `json:"adjectives"`
	Bio             []string           `json:"bio"`
	Clients         []string           `json:"clients"`
	Knowledge       []string           `json:"knowledge"`
	LinkedIn        string             `json:"linkedIn"`
	Lore            []string           `json:"lore"`
	MessageExamples [][]MessageExample `json:"messageExamples"`
	ModelProvider   string             `json:"modelProvider"`
	Name            string             `json:"name"`
	Plugins         []interface{}      `json:"plugins"`
	PostExamples    []string           `json:"postExamples"`
	Settings        CharacterSettings  `json:"settings"`
	Style           CharacterStyle     `json:"style"`
	System          string             `json:"system"`
	Topics          []string           `json:"topics"`
	Website         string             `json:"website"`
}

type SupabaseAgent struct {
	ID              string             `json:"id"`
	UserID          string             `json:"userId"`
	Adjectives      []string           `json:"adjectives"`
	Bio             []string           `json:"bio"`
	Clients         []string           `json:"clients"`
	Knowledge       []string           `json:"knowledge"`
	LinkedIn        string             `json:"linkedIn"`
	Lore            []string           `json:"lore"`
	MessageExamples [][]MessageExample `json:"messageExamples"`
	ModelProvider   string             `json:"modelProvider"`
	Name            string             `json:"name"`
	Plugins         []interface{}      `json:"plugins"`
	PostExamples    []string           `json:"postExamples"`
	Settings        CharacterSettings  `json:"settings"`
	Style           CharacterStyle     `json:"style"`
	System          string             `json:"system"`
	Topics          []string           `json:"topics"`
	Website         string             `json:"website"`
	CreatedAt       time.Time          `json:"createdAt"`
	UpdatedAt       time.Time          `json:"updatedAt"`
}

type StepData struct {
	Data       map[string]interface{} `json:"data"`
	IsComplete bool                   `json:"isComplete"`
}

type CharacterData struct {
	Adjectives      []string           `json:"adjectives"`
	Bio             []string           `json:"bio"`
	Clients         []string           `json:"clients"`
	Knowledge       []string           `json:"knowledge"`
	LinkedIn        string             `json:"linkedIn"`
	Lore            []string           `json:"lore"`
	MessageExamples [][]MessageExample `json:"messageExamples"`
	ModelProvider   string             `json:"modelProvider"`
	Name            string             `json:"name"`
	Plugins         []interface{}      `json:"plugins"`
	PostExamples    []string           `json:"postExamples"`
	Settings        CharacterSettings  `json:"settings"`
	Style           CharacterStyle     `json:"style"`
	System          string             `json:"system"`
	Topics          []string           `json:"topics"`
	Website         string             `json:"website"`
}

type Content struct {
	Text                 string                  `json:"text"`
	Action               *string                 `json:"action,omitempty"`
	Source               *string                 `json:"source,omitempty"`
	Url                  *string                 `json:"url,omitempty"`
	InReplyTo            *string                 `json:"inReplyTo,omitempty"`
	Attachments          *[]interface{}          `json:"attachments,omitempty"`
	AdditionalProperties *map[string]interface{} `json:"additionalProperties,omitempty"`
}

type MessageExample struct {
	Role    string  `json:"role"`
	Content Content `json:"content"`
}

type CharacterSettings struct {
	Model             string `json:"model"`
	POST_INTERVAL_MAX string `json:"POST_INTERVAL_MAX"`
	POST_INTERVAL_MIN string `json:"POST_INTERVAL_MIN"`
	TWITTER_EMAIL     string `json:"TWITTER_EMAIL"`
	TWITTER_PASSWORD  string `json:"TWITTER_PASSWORD"`
	TWITTER_USERNAME  string `json:"TWITTER_USERNAME"`
}

type CharacterStyle struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
}

type FirestoreAgent struct {
	AgentID   string    `json:"agentId"`
	Character AgentData `json:"character"`
	CreatedAt int64     `json:"createdAt"`
	UpdatedAt int64     `json:"updatedAt"`
	Status    Status    `json:"status"`
	UserID    string    `json:"userId"`
}

type Status struct {
	Active       bool   `json:"active"`
	LastActive   string `json:"lastActive"`
	RunningState string `json:"runningState"`
}

type Agent struct {
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	Clients []string `json:"clients"`
}

type ChannelsResponse struct {
	ID          string  `json:"id"`
	Guilds      []Guild `json:"guilds"`
	ServerCount int     `json:"serverCount"`
}

type Guild struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
