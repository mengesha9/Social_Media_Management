package agent

import (
	"agentapi/models"
	"agentapi/services/agents"
	"agentapi/services/firebase"
	"agentapi/services/supabase"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
)

type UserAgentHandler struct {
	agentService    agents.AgentService
	firebaseService *firebase.AgentService
	supabaseService *supabase.AgentService
}

func NewUserAgentHandler(agentService agents.AgentService, firebaseService *firebase.AgentService, supabaseService *supabase.AgentService) *UserAgentHandler {
	return &UserAgentHandler{
		agentService:    agentService,
		firebaseService: firebaseService,
		supabaseService: supabaseService,
	}
}

// this takes query params that will be a list of agent ids
// it will return a list of agent ids and their statuses
func (h *UserAgentHandler) GetUserAgentStatus(w http.ResponseWriter, r *http.Request) {
	log.Printf("Getting status")

	agentIDs := r.URL.Query().Get("agentIds")
	if agentIDs == "" {
		http.Error(w, "Agent IDs not found in request", http.StatusBadRequest)
		return
	}

	agentIDsList := strings.Split(agentIDs, ",")

	agentStatuses, err := h.agentService.GetAgentStatus(agentIDsList)
	if err != nil {
		log.Printf("Failed to get agent statuses: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent statuses: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(agentStatuses)
}

func (h *UserAgentHandler) GetAgentStatus(w http.ResponseWriter, r *http.Request) {
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}
}

func (h *UserAgentHandler) CreateUserAgent(w http.ResponseWriter, r *http.Request) {
	log.Printf("Received request to create user agent")

	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		log.Printf("No user ID found in request")
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}
	log.Printf("Processing request for user ID: %s", userID)

	var agentData models.DirectAgentData
	if err := json.NewDecoder(r.Body).Decode(&agentData); err != nil {
		log.Printf("Failed to decode request body: %v", err)
		http.Error(w, fmt.Sprintf("Failed to decode request body: %v", err), http.StatusBadRequest)
		return
	}
	log.Printf("Decoded agent data: %+v", agentData)

	agentID := uuid.New()
	log.Printf("Generated agent ID: %s", agentID.String())

	if err := h.agentService.StartAgent(agentID, agentData, userID); err != nil {
		log.Printf("Failed to start agent: %v", err)
		http.Error(w, fmt.Sprintf("Failed to start agent: %v", err), http.StatusInternalServerError)
		return
	}

	log.Printf("Successfully started agent")

	if err := h.supabaseService.CreateAgent(r.Context(), userID, agentID.String(), agentData); err != nil {
		// if stopErr := h.agentService.StopAgent(agentID); stopErr != nil {
		// 	log.Printf("Failed to stop agent after Supabase error: %v", stopErr)
		// }
		log.Printf("Failed to store agent in Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to store agent in Supabase: %v", err), http.StatusInternalServerError)
		return
	}
	log.Printf("Successfully stored agent in Supabase")

	response := map[string]interface{}{
		"success": true,
		"agentId": agentID.String(),
		"message": "Agent created successfully",
	}

	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(response); err != nil {
		log.Printf("Failed to encode response: %v", err)
		http.Error(w, fmt.Sprintf("Failed to encode response: %v", err), http.StatusInternalServerError)
		return
	}
	log.Printf("Successfully sent response to client")
}

func (h *UserAgentHandler) GetUserAgent(w http.ResponseWriter, r *http.Request) {
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	agentID := vars["id"]
	if agentID == "" {
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	agent, err := h.firebaseService.GetAgent(r.Context(), userID, agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(agent)
}

func (h *UserAgentHandler) ListUserAgents(w http.ResponseWriter, r *http.Request) {
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	agentList, err := h.firebaseService.ListAgents(r.Context(), userID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to list agents: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(agentList)
}

func (h *UserAgentHandler) DeleteUserAgent(w http.ResponseWriter, r *http.Request) {
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	agentID := vars["id"]
	if agentID == "" {
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	err = h.agentService.StopAgent(uid)
	if err != nil {
		if !strings.Contains(err.Error(), "404") {
			log.Printf("Warning: Failed to stop agent: %v", err)
		}
	}

	if err := h.firebaseService.DeleteAgent(r.Context(), userID, agentID); err != nil {
		http.Error(w, fmt.Sprintf("Failed to delete agent: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

func (h *UserAgentHandler) StopUserAgent(w http.ResponseWriter, r *http.Request) {
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	agentID := vars["id"]
	if agentID == "" {
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	// Get current agent state
	agent, err := h.firebaseService.GetAgent(r.Context(), userID, agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	// Try to stop the agent in the runner
	// Don't fail if the agent doesn't exist in the runner (404)
	if err := h.agentService.StopAgent(uid); err != nil {
		log.Printf("Warning: Failed to stop agent in runner: %v", err)
		// Only return error if it's not a 404
		if !strings.Contains(err.Error(), "404") {
			http.Error(w, fmt.Sprintf("Failed to stop agent: %v", err), http.StatusInternalServerError)
			return
		}
	}

	// Update the agent's status in Firebase
	agent.Status.Active = false
	agent.Status.RunningState = "stopped"
	agent.Status.LastActive = time.Now().UTC().Format(time.RFC3339)

	if err := h.firebaseService.UpdateAgentStatus(r.Context(), userID, agentID, agent.Status); err != nil {
		log.Printf("Failed to update agent status in Firebase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to update agent status: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

func (h *UserAgentHandler) UpdateOrStartUserAgent(w http.ResponseWriter, r *http.Request) {
	log.Printf("Received request to update or start user agent")
	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		log.Printf("No user ID found in request")
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	agentID := vars["id"]
	if agentID == "" {
		log.Printf("No agent ID found in request")
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	var agentData models.DirectAgentData
	if err := json.NewDecoder(r.Body).Decode(&agentData); err != nil {
		log.Printf("Failed to decode request body: %v", err)
		http.Error(w, fmt.Sprintf("Failed to decode request body: %v", err), http.StatusBadRequest)
		return
	}

	// uid, err := uuid.Parse(agentID)
	// if err != nil {
	// 	http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
	// 	return
	// }

	// Get current agent from Firestore
	currentAgent, err := h.supabaseService.GetAgent(r.Context(), userID, agentID)
	if err != nil {
		log.Printf("Failed to get agent from Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent from Supabase: %v", err), http.StatusInternalServerError)
		return
	}

	// TODO: make this just use the other function, we are going to be pinging eliza now
	// If agent is running, stop it first
	// if currentAgent.Status.RunningState == "running" {
	// 	log.Printf("Stopping running agent %s before update", agentID)
	// 	if err := h.agentService.StopAgent(uid); err != nil {
	// 		if !strings.Contains(err.Error(), "404") {
	// 			log.Printf("Warning: Failed to stop agent: %v", err)
	// 			http.Error(w, fmt.Sprintf("Failed to stop agent: %v", err), http.StatusInternalServerError)
	// 			return
	// 		}
	// 	}
	// 	// Update status to stopped
	// 	currentAgent.Status.RunningState = "stopped"
	// 	currentAgent.Status.Active = false
	// 	currentAgent.Status.LastActive = time.Now().UTC().Format(time.RFC3339)
	// }

	// Preserve Twitter credentials
	agentData.Settings.TWITTER_EMAIL = currentAgent.Settings.TWITTER_EMAIL
	agentData.Settings.TWITTER_PASSWORD = currentAgent.Settings.TWITTER_PASSWORD
	agentData.Settings.TWITTER_USERNAME = currentAgent.Settings.TWITTER_USERNAME

	// Create a new FirestoreAgent with the updated data
	updatedAgent := &models.SupabaseAgent{
		ID:            agentID,
		UserID:        userID,
		Clients:       agentData.Clients,
		Adjectives:    agentData.Adjectives,
		Bio:           agentData.Bio,
		Knowledge:     agentData.Knowledge,
		Lore:          agentData.Lore,
		Style:         agentData.Style,
		Topics:        agentData.Topics,
		PostExamples:  agentData.PostExamples,
		Plugins:       agentData.Plugins,
		System:        agentData.System,
		ModelProvider: agentData.ModelProvider,
		Name:          agentData.Name,
		LinkedIn:      agentData.LinkedIn,
		Website:       agentData.Website,
		Settings:      agentData.Settings,
		CreatedAt:     currentAgent.CreatedAt,
		UpdatedAt:     time.Now(),
	}

	// Update Firestore with the complete agent structure
	if err := h.supabaseService.UpdateAgent(r.Context(), userID, agentID, *updatedAgent); err != nil {
		log.Printf("Failed to update agent in Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to update agent in Supabase: %v", err), http.StatusInternalServerError)
		return
	}

	log.Printf("Successfully updated agent %s in Supabase", agentID)

	// TODO: implement this with the different config

	// Start the agent with the new configuration
	// if err := h.agentService.StartAgent(uid, agentData.Data, userID); err != nil {
	// 	log.Printf("Failed to start agent in runner: %v", err)
	// 	http.Error(w, fmt.Sprintf("Failed to start agent: %v", err), http.StatusInternalServerError)
	// 	return
	// }

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

// hasChanges compares the current agent in Firestore with the new agent data
func hasChanges(currentAgent *models.FirestoreAgent, newData models.AgentData) bool {
	// Compare relevant fields to determine if there are changes
	if currentAgent == nil {
		return true
	}

	// Compare basic fields
	if currentAgent.Character.Data.Name != newData.Data.Name ||
		currentAgent.Character.Data.System != newData.Data.System ||
		currentAgent.Character.Data.LinkedIn != newData.Data.LinkedIn ||
		currentAgent.Character.Data.Website != newData.Data.Website ||
		currentAgent.Character.Data.ModelProvider != newData.Data.ModelProvider ||
		!stringSlicesEqual(currentAgent.Character.Data.Bio, newData.Data.Bio) ||
		!stringSlicesEqual(currentAgent.Character.Data.Lore, newData.Data.Lore) ||
		!stringSlicesEqual(currentAgent.Character.Data.Topics, newData.Data.Topics) ||
		!stringSlicesEqual(currentAgent.Character.Data.Knowledge, newData.Data.Knowledge) ||
		!stringSlicesEqual(currentAgent.Character.Data.Adjectives, newData.Data.Adjectives) ||
		!stringSlicesEqual(currentAgent.Character.Data.PostExamples, newData.Data.PostExamples) {
		return true
	}

	// Compare settings
	if currentAgent.Character.Data.Settings.Model != newData.Data.Settings.Model ||
		currentAgent.Character.Data.Settings.POST_INTERVAL_MAX != newData.Data.Settings.POST_INTERVAL_MAX ||
		currentAgent.Character.Data.Settings.POST_INTERVAL_MIN != newData.Data.Settings.POST_INTERVAL_MIN {
		return true
	}

	// Compare style
	if !stringSlicesEqual(currentAgent.Character.Data.Style.All, newData.Data.Style.All) ||
		!stringSlicesEqual(currentAgent.Character.Data.Style.Chat, newData.Data.Style.Chat) ||
		!stringSlicesEqual(currentAgent.Character.Data.Style.Post, newData.Data.Style.Post) {
		return true
	}

	return false
}

// stringSlicesEqual compares two string slices for equality
func stringSlicesEqual(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i, v := range a {
		if v != b[i] {
			return false
		}
	}
	return true
}

func (h *UserAgentHandler) ListTemplates(w http.ResponseWriter, r *http.Request) {
	templates, err := h.firebaseService.ListTemplates(r.Context())
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to list templates: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(templates)
}
