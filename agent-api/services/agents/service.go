package agents

import (
	"agentapi/models"
	"database/sql"
	"log"

	"github.com/google/uuid"
)

type AgentService interface {
	StartAgent(id uuid.UUID, data models.DirectAgentData, userId string) error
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

func (s *agentService) StartAgent(id uuid.UUID, data models.DirectAgentData, userId string) error {
	log.Printf("Starting agent with ID %s", id.String())

	idStr := id.String()

	postIntervalMax := data.BehaviorLimits.PostFrequency.Max
	postIntervalMin := data.BehaviorLimits.PostFrequency.Min

	replyIntervalMax := data.BehaviorLimits.ReplyFrequency.Max
	replyIntervalMin := data.BehaviorLimits.ReplyFrequency.Min

	repostIntervalMax := data.BehaviorLimits.RepostFrequency.Max
	repostIntervalMin := data.BehaviorLimits.RepostFrequency.Min

	likeIntervalMax := data.BehaviorLimits.LikeFrequency.Max
	likeIntervalMin := data.BehaviorLimits.LikeFrequency.Min

	requiresPostApproval := data.BehaviorLimits.RequiresPostApproval
	requiresReplyApproval := data.BehaviorLimits.RequiresReplyApproval
	requiresRepostApproval := data.BehaviorLimits.RequiresRepostApproval
	requiresLikeApproval := data.BehaviorLimits.RequiresLikeApproval

	behaviorLimits := &models.BehaviorLimits{
		PostFrequency: models.ActionFrequency{
			Max: postIntervalMax,
			Min: postIntervalMin,
		},
		ReplyFrequency: models.ActionFrequency{
			Max: replyIntervalMax,
			Min: replyIntervalMin,
		},
		RepostFrequency: models.ActionFrequency{
			Max: repostIntervalMax,
			Min: repostIntervalMin,
		},
		LikeFrequency: models.ActionFrequency{
			Max: likeIntervalMax,
			Min: likeIntervalMin,
		},
		RequiresPostApproval:   requiresPostApproval,
		RequiresReplyApproval:  requiresReplyApproval,
		RequiresRepostApproval: requiresRepostApproval,
		RequiresLikeApproval:   requiresLikeApproval,
	}

	settings := &models.Settings{
		Model:            &data.Settings.Model,
		TWITTER_EMAIL:    &data.Settings.TWITTER_EMAIL,
		TWITTER_PASSWORD: &data.Settings.TWITTER_PASSWORD,
		TWITTER_USERNAME: &data.Settings.TWITTER_USERNAME,
	}

	log.Printf("Mapped settings (excluding sensitive data): Model=%s, TWITTER_USERNAME=%s",
		*settings.Model, *settings.TWITTER_USERNAME)

	config := models.Character{
		ID:              &idStr,
		UserID:          &userId,
		Name:            data.Name,
		System:          &data.System,
		ModelProvider:   "together",
		Bio:             data.Bio,
		Lore:            data.Lore,
		MessageExamples: data.MessageExamples,
		PostExamples:    data.PostExamples,
		Topics:          data.Topics,
		Adjectives:      data.Adjectives,
		Knowledge:       data.Knowledge,
		Plugins:         []models.StringPluginPair{},
		Clients:         data.Clients,
		Settings:        settings,
		Style: models.Style{
			All:  data.Style.All,
			Chat: data.Style.Chat,
			Post: data.Style.Post,
		},
		BehaviorLimits: behaviorLimits,
	}

	// log.Printf("Created character config: %+v", config)

	if config.Bio == nil {
		log.Printf("Initializing Bio array")
		config.Bio = make([]string, 0)
	}
	if config.Lore == nil {
		log.Printf("Initializing Lore array")
		config.Lore = make([]string, 0)
	}
	if config.MessageExamples == nil {
		log.Printf("Initializing MessageExamples array")
		config.MessageExamples = make([][]models.MessageExample, 0)
	}
	if config.PostExamples == nil {
		log.Printf("Initializing PostExamples array")
		config.PostExamples = make([]string, 0)
	}
	if config.Topics == nil {
		log.Printf("Initializing Topics array")
		config.Topics = make([]string, 0)
	}
	if config.Adjectives == nil {
		log.Printf("Initializing Adjectives array")
		config.Adjectives = make([]string, 0)
	}
	if config.Knowledge == nil {
		log.Printf("Initializing Knowledge array")
		config.Knowledge = make([]string, 0)
	}
	if config.Clients == nil {
		log.Printf("Initializing Clients array")
		config.Clients = make([]string, 0)
	}
	if config.Style.All == nil {
		log.Printf("Initializing Style.All array")
		config.Style.All = make([]string, 0)
	}
	if config.Style.Chat == nil {
		log.Printf("Initializing Style.Chat array")
		config.Style.Chat = make([]string, 0)
	}
	if config.Style.Post == nil {
		log.Printf("Initializing Style.Post array")
		config.Style.Post = make([]string, 0)
	}

	by, err := config.ToAgentRunnerFormat()
	if err != nil {
		log.Printf("Error converting config to agent runner format: %v", err)
		return err
	}

	// log.Printf("Sending config to agent runner: %s", *by)
	if err := startAgentInRunner(id, *by); err != nil {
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
