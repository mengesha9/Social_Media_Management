package models

import (
	"encoding/json"
	"fmt"
	"time"
)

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
	TwitterAccounts string             `json:"twitterAccounts"`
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
	Websites        string             `json:"websites"`
	BehaviorLimits  BehaviorLimits     `json:"behaviorLimits"`
}

type ActionFrequency struct {
	Min int `json:"min"`
	Max int `json:"max"`
}

type BehaviorLimits struct {
	PostFrequency          ActionFrequency `json:"postFrequency"`
	ReplyFrequency         ActionFrequency `json:"replyFrequency"`
	RepostFrequency        ActionFrequency `json:"repostFrequency"`
	LikeFrequency          ActionFrequency `json:"likeFrequency"`
	RequiresPostApproval   bool            `json:"requiresPostApproval"`
	RequiresReplyApproval  bool            `json:"requiresReplyApproval"`
	RequiresRepostApproval bool            `json:"requiresRepostApproval"`
	RequiresLikeApproval   bool            `json:"requiresLikeApproval"`
}

type IncomingBehaviorSettings struct {
	PostFrequency          ActionFrequency `json:"postFrequency,omitempty"`
	ReplyFrequency         ActionFrequency `json:"replyFrequency,omitempty"`
	RepostFrequency        ActionFrequency `json:"repostFrequency,omitempty"`
	LikeFrequency          ActionFrequency `json:"likeFrequency,omitempty"`
	RequiresPostApproval   bool            `json:"requiresPostApproval,omitempty"`
	RequiresReplyApproval  bool            `json:"requiresReplyApproval,omitempty"`
	RequiresRepostApproval bool            `json:"requiresRepostApproval,omitempty"`
	RequiresLikeApproval   bool            `json:"requiresLikeApproval,omitempty"`
}

type DirectAgentDataRaw struct {
	Adjectives      []string          `json:"adjectives"`
	Bio             []string          `json:"bio"`
	Clients         []string          `json:"clients"`
	Knowledge       []string          `json:"knowledge"`
	TwitterAccounts string            `json:"twitterAccounts"`
	Lore            []string          `json:"lore"`
	MessageExamples json.RawMessage   `json:"messageExamples"`
	ModelProvider   string            `json:"modelProvider"`
	Name            string            `json:"name"`
	Plugins         []interface{}     `json:"plugins"`
	PostExamples    []string          `json:"postExamples"`
	Settings        CharacterSettings `json:"settings"`
	Style           CharacterStyle    `json:"style"`
	System          string            `json:"system"`
	Topics          []string          `json:"topics"`
	Websites        string            `json:"websites"`
}

func (d *DirectAgentData) UnmarshalJSON(data []byte) error {
	var raw DirectAgentDataRaw
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}

	d.Adjectives = raw.Adjectives
	d.Bio = raw.Bio
	d.Clients = raw.Clients
	d.Knowledge = raw.Knowledge
	d.TwitterAccounts = raw.TwitterAccounts
	d.Lore = raw.Lore
	d.ModelProvider = raw.ModelProvider
	d.Name = raw.Name
	d.Plugins = raw.Plugins
	d.PostExamples = raw.PostExamples
	d.Settings = raw.Settings
	d.Style = raw.Style
	d.System = raw.System
	d.Topics = raw.Topics
	d.Websites = raw.Websites

	var messageExamples [][]MessageExample
	err := json.Unmarshal(raw.MessageExamples, &messageExamples)
	if err == nil {
		d.MessageExamples = messageExamples
		return nil
	}

	var simplifiedExamples []MessageExampleInput
	err = json.Unmarshal(raw.MessageExamples, &simplifiedExamples)
	if err != nil {
		return fmt.Errorf("failed to parse messageExamples: %v", err)
	}

	for _, example := range simplifiedExamples {
		d.MessageExamples = append(d.MessageExamples, []MessageExample{
			example.ToMessageExample(),
		})
	}

	return nil
}

type AgentSchedulerInfo struct {
	AgentID  string `json:"agentId"`
	UserID   string `json:"userId"`
	Plan     string `json:"plan"`
	Timezone string `json:"timezone"`
}

type SupabaseAgent struct {
	ID              string             `json:"id"`
	UserID          string             `json:"userId"`
	Adjectives      []string           `json:"adjectives"`
	Bio             []string           `json:"bio"`
	Clients         []string           `json:"clients"`
	Knowledge       []string           `json:"knowledge"`
	TwitterAccounts string             `json:"twitterAccounts,omitempty"`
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
	Websites        string             `json:"websites,omitempty"`
	CreatedAt       time.Time          `json:"createdAt"`
	UpdatedAt       time.Time          `json:"updatedAt"`
	BehaviorLimits  BehaviorLimits     `json:"behaviorLimits"`
}

type SupabaseAgent2 struct {
	ID              string            `json:"id"`
	UserID          string            `json:"userId"`
	Adjectives      []string          `json:"adjectives"`
	Bio             []string          `json:"bio"`
	Clients         []string          `json:"clients"`
	Knowledge       []string          `json:"knowledge"`
	TwitterAccounts string            `json:"twitterAccounts,omitempty"`
	Lore            []string          `json:"lore"`
	MessageExamples []MessageExample  `json:"messageExamples"`
	ModelProvider   string            `json:"modelProvider"`
	Name            string            `json:"name"`
	Plugins         []interface{}     `json:"plugins"`
	PostExamples    []string          `json:"postExamples"`
	Settings        CharacterSettings `json:"settings"`
	Style           CharacterStyle    `json:"style"`
	System          string            `json:"system"`
	Topics          []string          `json:"topics"`
	Websites        string            `json:"websites,omitempty"`
	CreatedAt       time.Time         `json:"createdAt"`
	UpdatedAt       time.Time         `json:"updatedAt"`
	BehaviorLimits  BehaviorLimits    `json:"behaviorLimits"`
}

type SupabaseUser struct {
	ID               string    `json:"id"`
	Email            string    `json:"email"`
	EmailVerified    bool      `json:"emailVerified"`
	FullName         string    `json:"fullName"`
	StripeCustomerID string    `json:"stripeCustomerID"`
	Timezone         string    `json:"timezone"`
	AgentLimit       int       `json:"agentLimit"`
	Plan             string    `json:"plan"`
	CreatedAt        time.Time `json:"createdAt"`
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
	LinkedIn        string             `json:"linkedIn,omitempty"`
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
	Website         string             `json:"website,omitempty"`
}

type Content struct {
	Text string `json:"text"`
}
type MessageExample struct {
	Role    string `json:"user"`
	Content struct {
		Text string `json:"text"`
	} `json:"content"`
}

type MessageExampleInput struct {
	User    string `json:"user"`
	Content string `json:"content"`
}

func (m *MessageExampleInput) ToMessageExample() MessageExample {
	return MessageExample{
		Role: m.User,
		Content: Content{
			Text: m.Content,
		},
	}
}

type CharacterSettings struct {
	Model            string `json:"model"`
	TWITTER_EMAIL    string `json:"TWITTER_EMAIL"`
	TWITTER_PASSWORD string `json:"TWITTER_PASSWORD"`
	TWITTER_USERNAME string `json:"TWITTER_USERNAME"`
}

type CharacterStyle struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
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
