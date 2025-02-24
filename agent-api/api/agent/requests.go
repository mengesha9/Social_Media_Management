package agent

import (
	"agentapi/models"
)

type CreateCharacterRequest = models.CharacterWrapper

type ReplyToMetadata struct {
	PostID       string `json:"postId"`
	PostAuthorID string `json:"postAuthorId"`
	PostContent  string `json:"postContent"`
	ReplyContent string `json:"replyContent"`
}

type PostMetadata struct {
	PostContent string `json:"postContent"`
}

type PendingTweetMetadata struct {
	Type    string      `json:"type"`   // "post" or "reply"
	Status  string      `json:"status"` // "pending"
	Client  string      `json:"client"` // "twitter"
	AgentID string      `json:"agentId"`
	Data    interface{} `json:"data"` // PostMetadata or ReplyToMetadata
}

type CreatePendingTweetRequest struct {
	Type    string      `json:"type"`
	Status  string      `json:"status"`
	Client  string      `json:"client"`
	AgentID string      `json:"agentId"`
	Data    interface{} `json:"data"`
}

type CreateActionRequest struct {
	Type    string                  `json:"type"`
	Status  string                  `json:"status"`
	Client  string                  `json:"client"`
	AgentID string                  `json:"agentId"`
	Data    CreateActionRequestData `json:"data"`
}

type CreateActionRequestData struct {
	PostID       string `json:"postId"`
	PostAuthorID string `json:"postAuthorId"`
	PostContent  string `json:"postContent"`
}

type UpdateTweetStatusRequest struct {
	TweetID  string `json:"tweetId"`
	TweetURL string `json:"tweetUrl"`
}
