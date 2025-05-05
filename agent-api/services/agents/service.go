package agents

import (
	"agentapi/api/types"
	"agentapi/models"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"

	"github.com/google/uuid"
)

type AgentService interface {
	StartAgent(id uuid.UUID, data *types.Agent, userId string) error
	StopAgent(id uuid.UUID) error
	GetAgentStatus(id []string) (map[string]bool, error)
}

type agentService struct {
	runtimeTracker *RuntimeTracker
}

func NewAgentService(db *sql.DB, stripeKey string, hourlyMeterID string) AgentService {
	return &agentService{
		runtimeTracker: NewRuntimeTracker(db, stripeKey, hourlyMeterID),
	}
}

func (s *agentService) GetAgentStatus(id []string) (map[string]bool, error) {
	return getAgentStatusFromRunner(id)
}

func (s *agentService) StartAgent(id uuid.UUID, data *types.Agent, userId string) error {
	log.Printf("Starting agent with ID %s", id.String())

	if data == nil {
		return fmt.Errorf("agent data is nil")
	}

	if data.Auth == nil {
		return fmt.Errorf("agent auth data is nil")
	}

	if data.AgentBehaviorLimits == nil {
		return fmt.Errorf("agent behavior limits are nil")
	}

	if data.Character == nil {
		return fmt.Errorf("agent character data is nil")
	}

	idStr := id.String()

	SettingsStruct := &models.Settings{
		Model:            &data.ModelProvider,
		TWITTER_EMAIL:    data.Auth.Twitter.Email,
		TWITTER_PASSWORD: data.Auth.Twitter.Password,
		TWITTER_USERNAME: data.Auth.Twitter.Username,
	}

	PostFrequency := &models.ActionFrequency{
		Max: data.AgentBehaviorLimits.PostFrequency.Max,
		Min: data.AgentBehaviorLimits.PostFrequency.Min,
	}

	ReplyFrequency := &models.ActionFrequency{
		Max: data.AgentBehaviorLimits.ReplyFrequency.Max,
		Min: data.AgentBehaviorLimits.ReplyFrequency.Min,
	}

	RepostFrequency := &models.ActionFrequency{
		Max: data.AgentBehaviorLimits.RepostFrequency.Max,
		Min: data.AgentBehaviorLimits.RepostFrequency.Min,
	}

	LikeFrequency := &models.ActionFrequency{
		Max: data.AgentBehaviorLimits.LikeFrequency.Max,
		Min: data.AgentBehaviorLimits.LikeFrequency.Min,
	}

	BehaviorLimitsStruct := &models.BehaviorLimits{
		PostFrequency:          *PostFrequency,
		ReplyFrequency:         *ReplyFrequency,
		RepostFrequency:        *RepostFrequency,
		LikeFrequency:          *LikeFrequency,
		RequiresPostApproval:   data.AgentBehaviorLimits.RequiresPostApproval,
		RequiresReplyApproval:  data.AgentBehaviorLimits.RequiresReplyApproval,
		RequiresRepostApproval: data.AgentBehaviorLimits.RequiresRepostApproval,
		RequiresLikeApproval:   data.AgentBehaviorLimits.RequiresLikeApproval,
	}

	log.Printf("Mapped settings (excluding sensitive data): Model=%s, TWITTER_USERNAME=%s",
		*SettingsStruct.Model, *SettingsStruct.TWITTER_USERNAME)

	messageExamples := make([]models.MessageExample, len(data.Character.MessageExamples))
	for i, ex := range data.Character.MessageExamples {
		if ex.User == nil || ex.Content == nil || ex.Content.Text == nil {
			return fmt.Errorf("invalid message example at index %d: missing required fields", i)
		}
		messageExamples[i] = models.MessageExample{
			Role:    *ex.User,
			Content: models.Content{Text: *ex.Content.Text},
		}
	}

	config := models.ElizaCharacter{
		ID:              &idStr,
		UserID:          &userId,
		Name:            data.Name,
		System:          &data.Character.SystemPrompt,
		ModelProvider:   "together",
		Bio:             data.Character.Bio,
		Lore:            data.Character.Lore,
		MessageExamples: [][]models.MessageExample{messageExamples},
		PostExamples:    data.Character.PostExamples,
		Topics:          data.Character.Topics,
		Adjectives:      data.Character.Adjectives,
		Knowledge:       data.Character.Knowledge,
		Plugins:         []models.StringPluginPair{},
		Clients:         data.Clients,
		Settings:        SettingsStruct,
		Style: models.Style{
			All:  data.Character.GeneralStyle,
			Chat: data.Character.ChatStyle,
			Post: data.Character.PostStyle,
		},
		BehaviorLimits: BehaviorLimitsStruct,
	}

	stringifiedConfig, err := json.Marshal(config)
	if err != nil {
		log.Printf("Error stringifying config: %v", err)
		return err
	}

	if err := startAgentInRunner(id, string(stringifiedConfig)); err != nil {
		log.Printf("Error starting agent in runner: %v", err)
		return err
	}

	// Start runtime tracking
	log.Printf("Starting runtime tracking for agent %s", id.String())
	if err := s.runtimeTracker.StartTracking(id); err != nil {
		log.Printf("Warning: Failed to start runtime tracking: %v", err)
	}

	return nil
}

func (s *agentService) StopAgent(id uuid.UUID) error {
	log.Printf("Stopping runtime tracking for agent %s", id.String())
	if err := s.runtimeTracker.StopTracking(id); err != nil {
		log.Printf("Warning: Failed to stop runtime tracking: %v", err)
	}
	return stopAgentInRunner(id)
}
