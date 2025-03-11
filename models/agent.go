package models

import (
	"encoding/json"
)

type Settings struct {
	Model             *string `json:"model"`
	POST_INTERVAL_MAX *string `json:"post_interval_max"`
	POST_INTERVAL_MIN *string `json:"post_interval_min"`
	TWITTER_EMAIL     *string `json:"twitter_email"`
	TWITTER_PASSWORD  *string `json:"twitter_password"`
	TWITTER_USERNAME  *string `json:"twitter_username"`
}

type DirectAgentData struct {
	Clients         []string        `json:"clients"`
	Adjectives      []string        `json:"adjectives"`
	Bio             []string        `json:"bio"`
	Knowledge       []string        `json:"knowledge"`
	Lore            []string        `json:"lore"`
	Style           Style           `json:"style"`
	Topics          []string        `json:"topics"`
	PostExamples    []string        `json:"post_examples"`
	Plugins         []PluginPair    `json:"plugins"`
	System          string          `json:"system"`
	ModelProvider   string          `json:"model_provider"`
	Name            string          `json:"name"`
	Settings        Settings        `json:"settings"`
	MessageExamples [][]interface{} `json:"message_examples"`
	LinkedIn        *string         `json:"linkedin,omitempty"`
	Website         *string         `json:"website,omitempty"`
}

type Style struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
}

type PluginPair struct {
	Name   string `json:"name"`
	Config string `json:"config"`
}

type Character struct {
	ID              *string         `json:"id,omitempty"`
	Clients         []string        `json:"clients"`
	Adjectives      []string        `json:"adjectives"`
	Bio             []string        `json:"bio"`
	Knowledge       []string        `json:"knowledge"`
	Lore            []string        `json:"lore"`
	Style           Style           `json:"style"`
	Topics          []string        `json:"topics"`
	PostExamples    []string        `json:"post_examples"`
	Plugins         []PluginPair    `json:"plugins"`
	System          string          `json:"system"`
	ModelProvider   string          `json:"model_provider"`
	Name            string          `json:"name"`
	Settings        Settings        `json:"settings"`
	MessageExamples [][]interface{} `json:"message_examples"`
}

func (c *Character) ToAgentRunnerFormat() (*string, error) {
	// Convert character to JSON string
	jsonBytes, err := json.Marshal(c)
	if err != nil {
		return nil, err
	}
	str := string(jsonBytes)
	return &str, nil
}

type AgentStats struct {
	// Add fields as needed
}
