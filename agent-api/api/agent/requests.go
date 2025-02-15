package agent

import (
	"agentapi/models"
)

type CreateCharacterRequest = models.CharacterWrapper

type ReplyToMetadata struct {
	TweetID   string `json:"tweetId"`
	Content   string `json:"content"`
	Author    string `json:"author"`
	URL       string `json:"url"`
}

type PendingTweetMetadata struct {
	AgentName       string          `json:"agentName"`
	TwitterUsername string          `json:"twitterUsername"`
	ReplyTo         *ReplyToMetadata `json:"replyTo,omitempty"`
}

type CreatePendingTweetRequest struct {
	AgentID   string              `json:"agentId"`
	UserID    string              `json:"userId"`
	Content   string              `json:"content"`
	Type      string             `json:"type,omitempty"` // "post" or "reply"
	Metadata  PendingTweetMetadata `json:"metadata"`
}

type AddActionRequest struct {
	ActionType   string `json:"actionType"`
	TweetAuthor string `json:"tweetAuthor"`
	TweetText   string `json:"tweetText"`
	TweetURL    string `json:"tweetUrl"`
}

type UpdateTweetStatusRequest struct {
	TweetID  string `json:"tweetId"`
	TweetURL string `json:"tweetUrl"`
}