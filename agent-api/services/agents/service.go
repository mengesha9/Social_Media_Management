package agents

import (
	"agentapi/models"
	"log"

	"github.com/google/uuid"
)

type AgentService interface {
	StartAgent(id uuid.UUID, data models.DirectAgentData, userId string) error
	StopAgent(id uuid.UUID) error
	GetRunningAgents() (*[]models.Agent, error)
	GetAgentChannels(id uuid.UUID) (*models.ChannelsResponse, error)
	GetAgentMemories(agentID uuid.UUID, roomID uuid.UUID) (*map[string]interface{}, error)
	GetAgentStatus(id []string) (map[string]bool, error)
}

type agentService struct{}

func NewAgentService() AgentService {
	return &agentService{}
}

func (s *agentService) GetAgentStatus(id []string) (map[string]bool, error) {
	return getAgentStatusFromRunner(id)
}

func (s *agentService) StartAgent(id uuid.UUID, data models.DirectAgentData, userId string) error {
	log.Printf("Starting agent with ID %s", id.String())
	log.Printf("Received agent data: %+v", data)
	log.Printf("Received user ID: %s", userId)

	idStr := id.String()

	twitterEmail := data.Settings.TWITTER_EMAIL
	twitterPassword := data.Settings.TWITTER_PASSWORD
	twitterUsername := data.Settings.TWITTER_USERNAME

	postIntervalMin := data.Settings.POST_INTERVAL_MIN
	postIntervalMax := data.Settings.POST_INTERVAL_MAX

	settings := &models.Settings{
		Model:             &data.Settings.Model,
		POST_INTERVAL_MAX: &postIntervalMax,
		POST_INTERVAL_MIN: &postIntervalMin,
		TWITTER_EMAIL:     &twitterEmail,
		TWITTER_PASSWORD:  &twitterPassword,
		TWITTER_USERNAME:  &twitterUsername,
	}
	log.Printf("Mapped settings (excluding sensitive data): Model=%s, POST_INTERVAL_MIN=%s, POST_INTERVAL_MAX=%s, TWITTER_USERNAME=%s",
		*settings.Model, *settings.POST_INTERVAL_MIN, *settings.POST_INTERVAL_MAX, *settings.TWITTER_USERNAME)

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
	}

	log.Printf("Created character config: %+v", config)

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

	log.Printf("Sending config to agent runner: %s", *by)
	return startAgentInRunner(id, *by)
}

func (s *agentService) StopAgent(id uuid.UUID) error {
	return stopAgentInRunner(id)
}

func (s *agentService) GetRunningAgents() (*[]models.Agent, error) {
	return getRunningAgentsFromRunner()
}

func (s *agentService) GetAgentChannels(id uuid.UUID) (*models.ChannelsResponse, error) {
	return getAgentChannelsFromRunner(id)
}

func (s *agentService) GetAgentMemories(agentID uuid.UUID, roomID uuid.UUID) (*map[string]interface{}, error) {
	return getAgentMemoriesFromRunner(agentID, roomID)
}
