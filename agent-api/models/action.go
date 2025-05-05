package models

import (
	"time"

	"github.com/google/uuid"
)

type Action struct {
	AgentID string       `json:"agentId"`
	Type    ActionType   `json:"type"`
	Status  ActionStatus `json:"status"`
	Client  string       `json:"client"`
	Data    ActionData   `json:"data"`
}

type PendingAction struct {
	ID        uuid.UUID    `json:"id"`
	AgentID   string       `json:"agentId"`
	Type      ActionType   `json:"type"`
	Status    ActionStatus `json:"status"`
	Client    string       `json:"client"`
	Data      ActionData   `json:"data"`
	PostAt    time.Time    `json:"postAt,omitempty"`
	UpdatedAt time.Time    `json:"updatedAt"`
	CreatedAt time.Time    `json:"createdAt"`
}

type ActionType string
type ActionStatus string

const (
	ActionTypePost   ActionType = "post"
	ActionTypeRepost ActionType = "repost"
	ActionTypeReply  ActionType = "reply"
	ActionTypeLike   ActionType = "like"
)

const (
	ActionStatusPending   ActionStatus = "pending"
	ActionStatusApproved  ActionStatus = "approved"
	ActionStatusScheduled ActionStatus = "scheduled"
	ActionStatusRejected  ActionStatus = "rejected"
)

type ActionData struct {
	PostContent  string `json:"postContent,omitempty"`
	ReplyContent string `json:"replyContent,omitempty"`
	Tweet        Tweet  `json:"tweet,omitempty"`
}
type Tweet struct {
	ID     string `json:"id"`
	Author string `json:"username"`
}
