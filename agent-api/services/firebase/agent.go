package firebase

import (
	"agentapi/models"
	"context"
	"fmt"
	"log"
	"time"

	"cloud.google.com/go/firestore"
)

type AgentService struct {
	client *firestore.Client
}

func NewAgentService(client *firestore.Client) *AgentService {
	return &AgentService{
		client: client,
	}
}

func (s *AgentService) CreateAgent(ctx context.Context, userID string, agentID string, data models.AgentData) error {
	now := time.Now().Unix()

	log.Printf("Creating agent in Firebase - Initial Data: %+v", data)
	log.Printf("AuthData: %+v", data.AuthData)
	log.Printf("AdvanceData: %+v", data.AdvanceData)
	log.Printf("Character Data: %+v", data.Data)

	if data.Data.Settings.Model == "" {
		log.Printf("Setting default model to 'together'")
		data.Data.Settings.Model = "together"
	}

	if data.AuthData.Data == nil {
		log.Printf("Initializing AuthData.Data map")
		data.AuthData.Data = make(map[string]interface{})
	}
	if data.BackgroundData.Data == nil {
		log.Printf("Initializing BackgroundData.Data map")
		data.BackgroundData.Data = make(map[string]interface{})
	}
	if data.ProfileData.Data == nil {
		log.Printf("Initializing ProfileData.Data map")
		data.ProfileData.Data = make(map[string]interface{})
	}
	if data.VoiceData.Data == nil {
		log.Printf("Initializing VoiceData.Data map")
		data.VoiceData.Data = make(map[string]interface{})
	}
	if data.AdvanceData.Data == nil {
		log.Printf("Initializing AdvanceData.Data map")
		data.AdvanceData.Data = make(map[string]interface{})
	}

	if data.Data.Bio == nil {
		log.Printf("Initializing Bio array")
		data.Data.Bio = make([]string, 0)
	}
	if data.Data.Lore == nil {
		log.Printf("Initializing Lore array")
		data.Data.Lore = make([]string, 0)
	}
	if data.Data.MessageExamples == nil {
		log.Printf("Initializing MessageExamples array")
		data.Data.MessageExamples = make([][]models.MessageExample, 0)
	}
	if data.Data.PostExamples == nil {
		log.Printf("Initializing PostExamples array")
		data.Data.PostExamples = make([]string, 0)
	}
	if data.Data.Topics == nil {
		log.Printf("Initializing Topics array")
		data.Data.Topics = make([]string, 0)
	}
	if data.Data.Adjectives == nil {
		log.Printf("Initializing Adjectives array")
		data.Data.Adjectives = make([]string, 0)
	}
	if data.Data.Knowledge == nil {
		log.Printf("Initializing Knowledge array")
		data.Data.Knowledge = make([]string, 0)
	}
	if data.Data.Clients == nil {
		log.Printf("Initializing Clients array")
		data.Data.Clients = make([]string, 0)
	}
	if data.Data.Style.All == nil {
		log.Printf("Initializing Style.All array")
		data.Data.Style.All = make([]string, 0)
	}
	if data.Data.Style.Chat == nil {
		log.Printf("Initializing Style.Chat array")
		data.Data.Style.Chat = make([]string, 0)
	}
	if data.Data.Style.Post == nil {
		log.Printf("Initializing Style.Post array")
		data.Data.Style.Post = make([]string, 0)
	}

	agent := models.FirestoreAgent{
		AgentID:   agentID,
		Character: data,
		CreatedAt: now,
		UpdatedAt: now,
		UserID:    userID,
		Status: models.Status{
			Active:     true,
			LastActive: time.Now().UTC().Format(time.RFC3339),
		},
	}

	log.Printf("Final agent data before storing: %+v", agent)

	_, err := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Set(ctx, agent)
	if err != nil {
		log.Printf("Error storing agent in Firestore: %v", err)
		return fmt.Errorf("failed to create agent in Firestore: %v", err)
	}

	log.Printf("Successfully stored agent in Firestore")
	return nil
}

func (s *AgentService) UpdateAgentStatus(ctx context.Context, userID string, agentID string, status models.Status) error {
	agentRef := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID)

	updates := []firestore.Update{
		{Path: "Status", Value: status},
		{Path: "UpdatedAt", Value: time.Now().Unix()},
	}

	_, err := agentRef.Update(ctx, updates)
	if err != nil {
		return fmt.Errorf("failed to update agent status: %v", err)
	}

	return nil
}

func (s *AgentService) GetAgent(ctx context.Context, userID string, agentID string) (*models.FirestoreAgent, error) {
	doc, err := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Get(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent: %v", err)
	}

	var agent models.FirestoreAgent
	if err := doc.DataTo(&agent); err != nil {
		return nil, fmt.Errorf("failed to parse agent data: %v", err)
	}

	return &agent, nil
}

func (s *AgentService) DeleteAgent(ctx context.Context, userID string, agentID string) error {
	batch := s.client.Batch()

	// Delete all actions associated with this agent from the top-level actions collection
	actionsRef := s.client.Collection("actions")
	actions, err := actionsRef.Where("agentId", "==", agentID).Documents(ctx).GetAll()
	if err != nil {
		log.Printf("Error querying actions for agent %s: %v", agentID, err)
		return fmt.Errorf("failed to query actions: %v", err)
	}

	// Add each action document to the batch for deletion
	for _, action := range actions {
		batch.Delete(action.Ref)
	}

	// Delete the agent's actions subcollection if it exists
	agentActionsRef := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions")
	agentActions, err := agentActionsRef.Documents(ctx).GetAll()
	if err != nil && err.Error() != "missing" {
		log.Printf("Error querying agent's actions subcollection: %v", err)
		return fmt.Errorf("failed to query agent's actions: %v", err)
	}

	// Add each action from the subcollection to the batch for deletion
	for _, action := range agentActions {
		batch.Delete(action.Ref)
	}

	// Delete the agent document itself
	agentRef := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID)
	batch.Delete(agentRef)

	// Commit the batch
	_, err = batch.Commit(ctx)
	if err != nil {
		log.Printf("Error committing batch delete for agent %s: %v", agentID, err)
		return fmt.Errorf("failed to delete agent and actions: %v", err)
	}

	totalActions := len(actions) + len(agentActions)
	log.Printf("Successfully deleted agent %s and %d associated actions", agentID, totalActions)
	return nil
}

func (s *AgentService) ListAgents(ctx context.Context, userID string) ([]models.FirestoreAgent, error) {
	docs, err := s.client.Collection("agent").Doc(userID).Collection("agents").Documents(ctx).GetAll()
	if err != nil {
		return nil, fmt.Errorf("failed to list agents: %v", err)
	}

	var agents []models.FirestoreAgent
	for _, doc := range docs {
		var agent models.FirestoreAgent
		if err := doc.DataTo(&agent); err != nil {
			return nil, fmt.Errorf("failed to parse agent data: %v", err)
		}
		agents = append(agents, agent)
	}

	return agents, nil
}

func (s *AgentService) UpdateAgentRunningState(ctx context.Context, userID string, agentID string, runningState string) error {
	agentRef := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID)

	updates := []firestore.Update{
		{Path: "status.runningState", Value: runningState},
		{Path: "updatedAt", Value: time.Now().Unix()},
	}

	_, err := agentRef.Update(ctx, updates)
	if err != nil {
		return fmt.Errorf("failed to update agent running state: %v", err)
	}

	return nil
}

func (s *AgentService) ListTemplates(ctx context.Context) ([]models.Template, error) {
	log.Printf("Fetching templates from Firestore")

	// Query the top-level "templates" collection
	docs, err := s.client.Collection("templates").Documents(ctx).GetAll()
	if err != nil {
		log.Printf("Error fetching templates: %v", err)
		return nil, fmt.Errorf("failed to list templates: %v", err)
	}

	var templates []models.Template
	for _, doc := range docs {
		var template models.Template
		if err := doc.DataTo(&template); err != nil {
			log.Printf("Error parsing template data for doc %s: %v", doc.Ref.ID, err)
			return nil, fmt.Errorf("failed to parse template data: %v", err)
		}
		template.ID = doc.Ref.ID

		// Initialize Details.Content if it's null
		if template.Details.Content == nil {
			template.Details.Content = make([]models.DetailContent, 0)
		}

		templates = append(templates, template)
	}

	log.Printf("Successfully fetched %d templates", len(templates))
	return templates, nil
}

// UpdateAgent updates an existing agent in Firestore with the complete agent structure
func (s *AgentService) UpdateAgent(ctx context.Context, userID string, agentID string, agent *models.FirestoreAgent) error {
	log.Printf("Updating agent in Firestore - User ID: %s, Agent ID: %s", userID, agentID)

	// Get the document reference for the agent document
	agentRef := s.client.Collection("agent").Doc(userID).Collection("agents").Doc(agentID)

	// Create the update data structure that matches the existing schema
	updateData := map[string]interface{}{
		"AgentID":   agentID,
		"UserID":    userID,
		"CreatedAt": agent.CreatedAt,
		"UpdatedAt": agent.UpdatedAt,
		"Status":    agent.Status,
		"Character": map[string]interface{}{
			"BuildStep": agent.Character.BuildStep,
			"Mode":      agent.Character.Mode,
			"AuthData": map[string]interface{}{
				"Data":       agent.Character.AuthData.Data,
				"IsComplete": agent.Character.AuthData.IsComplete,
			},
			"BackgroundData": map[string]interface{}{
				"Data":       agent.Character.BackgroundData.Data,
				"IsComplete": agent.Character.BackgroundData.IsComplete,
			},
			"ProfileData": map[string]interface{}{
				"Data":       agent.Character.ProfileData.Data,
				"IsComplete": agent.Character.ProfileData.IsComplete,
			},
			"VoiceData": map[string]interface{}{
				"Data":       agent.Character.VoiceData.Data,
				"IsComplete": agent.Character.VoiceData.IsComplete,
			},
			"AdvanceData": map[string]interface{}{
				"Data":       agent.Character.AdvanceData.Data,
				"IsComplete": agent.Character.AdvanceData.IsComplete,
			},
			"Data": map[string]interface{}{
				"Adjectives":      agent.Character.Data.Adjectives,
				"Bio":             agent.Character.Data.Bio,
				"Clients":         agent.Character.Data.Clients,
				"Knowledge":       agent.Character.Data.Knowledge,
				"LinkedIn":        agent.Character.Data.LinkedIn,
				"Lore":            agent.Character.Data.Lore,
				"MessageExamples": agent.Character.Data.MessageExamples,
				"ModelProvider":   agent.Character.Data.ModelProvider,
				"Name":            agent.Character.Data.Name,
				"Plugins":         agent.Character.Data.Plugins,
				"PostExamples":    agent.Character.Data.PostExamples,
				"Settings": map[string]interface{}{
					"Model":             agent.Character.Data.Settings.Model,
					"POST_INTERVAL_MAX": agent.Character.Data.Settings.POST_INTERVAL_MAX,
					"POST_INTERVAL_MIN": agent.Character.Data.Settings.POST_INTERVAL_MIN,
					"TWITTER_EMAIL":     agent.Character.Data.Settings.TWITTER_EMAIL,
					"TWITTER_PASSWORD":  agent.Character.Data.Settings.TWITTER_PASSWORD,
					"TWITTER_USERNAME":  agent.Character.Data.Settings.TWITTER_USERNAME,
				},
				"Style": map[string]interface{}{
					"All":  agent.Character.Data.Style.All,
					"Chat": agent.Character.Data.Style.Chat,
					"Post": agent.Character.Data.Style.Post,
				},
				"System":  agent.Character.Data.System,
				"Topics":  agent.Character.Data.Topics,
				"Website": agent.Character.Data.Website,
			},
		},
	}

	// Log the update operation
	log.Printf("Updating agent document at path: agent/%s/agents/%s", userID, agentID)

	// Use Set with merge option to update the document
	_, err := agentRef.Set(ctx, updateData, firestore.MergeAll)
	if err != nil {
		log.Printf("Error updating agent in Firestore: %v", err)
		return fmt.Errorf("failed to update agent in Firestore: %v", err)
	}

	log.Printf("Successfully updated agent document")
	return nil
}
