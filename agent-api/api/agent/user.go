package agent

import (
	"agentapi/models"
	"agentapi/services/agents"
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
	supabaseService *supabase.AgentService
}

func NewUserAgentHandler(agentService agents.AgentService, _ interface{}, supabaseService *supabase.AgentService) *UserAgentHandler {
	return &UserAgentHandler{
		agentService:    agentService,
		supabaseService: supabaseService,
	}
}

// Helper function to apply CORS headers
func applyCORSHeaders(w http.ResponseWriter, r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return false
	}

	// Allow specific origins
	if origin == "https://squib-git-dev-setup-squib.vercel.app" || 
	   origin == "https://api.heysquib.com" || 
	   origin == "https://heysquib.com" || 
	   strings.HasSuffix(origin, ".vercel.app") {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-ID, X-Agent-ID")
	}

	// Handle preflight OPTIONS request
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return true
	}

	return false
}

// this takes query params that will be a list of agent ids
// it will return a list of agent ids and their statuses
func (h *UserAgentHandler) GetUserAgentStatus(w http.ResponseWriter, r *http.Request) {
	log.Printf("Getting status")

	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}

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

	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}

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

	if err := h.supabaseService.CreateAgent(r.Context(), userID, agentID.String(), agentData); err != nil {
		log.Printf("Failed to store agent in Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to store agent in Supabase: %v", err), http.StatusInternalServerError)
		return
	}
	log.Printf("Successfully stored agent in Supabase")

	if err := h.agentService.StartAgent(agentID, agentData, userID); err != nil {
		log.Printf("Failed to start agent in Eliza: %v", err)
		response := map[string]interface{}{
			"success": false,
			"agentId": agentID.String(),
			"message": fmt.Sprintf("Agent created but failed to start: %v", err),
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusPartialContent)
		json.NewEncoder(w).Encode(response)
		return
	}

	log.Printf("Successfully started agent in Eliza")

	response := map[string]interface{}{
		"success": true,
		"agentId": agentID.String(),
		"message": "Agent created and started successfully",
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
	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}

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

	agent, err := h.supabaseService.GetAgent(r.Context(), agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(agent)
}

func (h *UserAgentHandler) ListUserAgents(w http.ResponseWriter, r *http.Request) {
	// TODO: Implement ListAgents in Supabase service
	http.Error(w, "Not implemented", http.StatusNotImplemented)
}

func (h *UserAgentHandler) DeleteUserAgent(w http.ResponseWriter, r *http.Request) {
	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}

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

	// First try to stop the agent in Eliza
	err = h.agentService.StopAgent(uid)
	if err != nil {
		if !strings.Contains(err.Error(), "404") {
			log.Printf("Warning: Failed to stop agent: %v", err)
		} else {
			log.Printf("Agent was not running in Eliza, proceeding with deletion")
		}
	}

	if err := h.supabaseService.DeleteAgent(r.Context(), userID, agentID); err != nil {
		log.Printf("Failed to delete agent from Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to delete agent: %v", err), http.StatusInternalServerError)
		return
	}

	response := map[string]interface{}{
		"success": true,
		"message": "Agent deleted successfully",
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *UserAgentHandler) ToggleUserAgentStatus(w http.ResponseWriter, r *http.Request) {
	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}
	
	vars := mux.Vars(r)
	agentID := vars["id"]
	if agentID == "" {
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}
	log.Printf("Toggling agent status for agent %s", agentID)

	agentStatus, err := h.agentService.GetAgentStatus([]string{agentID})
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	log.Printf("Current agent status: %+v", agentStatus[agentID])
	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	if agentStatus[agentID] {
		// agent is running, stop it
		err = h.agentService.StopAgent(uid)
		if err != nil {
			http.Error(w, fmt.Sprintf("Failed to stop agent: %v", err), http.StatusInternalServerError)
			return
		}
		log.Printf("Successfully stopped agent")
		response := map[string]bool{
			agentID: false,
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(response)
	} else {
		// agent is not running, start it, we have to get the rest of the agent data to do this
		agentData, err := h.supabaseService.GetAgent(r.Context(), agentID)
		if err != nil {
			http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
			return
		}
		directAgentData := models.DirectAgentData{
			Clients:         agentData.Clients,
			Adjectives:      agentData.Adjectives,
			Bio:             agentData.Bio,
			Knowledge:       agentData.Knowledge,
			Lore:            agentData.Lore,
			Style:           agentData.Style,
			Topics:          agentData.Topics,
			PostExamples:    agentData.PostExamples,
			Plugins:         agentData.Plugins,
			System:          agentData.System,
			ModelProvider:   agentData.ModelProvider,
			Name:            agentData.Name,
			Settings:        agentData.Settings,
			MessageExamples: agentData.MessageExamples,
			LinkedIn:        agentData.LinkedIn,
			Website:         agentData.Website,
		}
		err = h.agentService.StartAgent(uid, directAgentData, agentData.UserID)
		if err != nil {
			http.Error(w, fmt.Sprintf("Failed to start agent: %v", err), http.StatusInternalServerError)
			return
		}
		log.Printf("Successfully started agent")
		response := map[string]bool{
			agentID: true,
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(response)
	}
}

// StopUserAgent handles the request to stop a user agent
func (h *UserAgentHandler) StopUserAgent(w http.ResponseWriter, r *http.Request) {
	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}

	// Extract agent ID from URL parameters
	vars := mux.Vars(r)
	agentID := vars["id"]

	// Parse the agent ID into a UUID
	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	// Call the service to stop the agent
	err = h.agentService.StopAgent(uid)
	if err != nil {
		// Check if it's a "not found" error
		if strings.Contains(err.Error(), "404") {
			// Agent wasn't running, which is fine for a stop request
			log.Printf("Agent %s was not running, nothing to stop", agentID)

			// Return success response since the end state is what was requested
			w.WriteHeader(http.StatusOK)
			json.NewEncoder(w).Encode(map[string]string{
				"status":  "success",
				"message": "Agent is not running",
			})
			return
		}

		// For other errors, return an error response
		log.Printf("Error stopping agent %s: %v", agentID, err)
		http.Error(w, fmt.Sprintf("Failed to stop agent: %v", err), http.StatusInternalServerError)
		return
	}

	// Return success response
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "success",
		"message": "Agent stopped successfully",
	})
}

func (h *UserAgentHandler) UpdateOrStartUserAgent(w http.ResponseWriter, r *http.Request) {
	log.Printf("Received request to update or start user agent")
	
	// Apply CORS headers, and return early if it's a preflight request
	if applyCORSHeaders(w, r) {
		return
	}
	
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

	// Get current agent from Supabase
	currentAgent, err := h.supabaseService.GetAgent(r.Context(), agentID)
	if err != nil {
		log.Printf("Failed to get agent from Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent from Supabase: %v", err), http.StatusInternalServerError)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		log.Printf("Invalid agent ID format: %v", err)
		http.Error(w, fmt.Sprintf("Invalid agent ID format: %v", err), http.StatusBadRequest)
		return
	}

	// Preserve Twitter credentials
	agentData.Settings.TWITTER_EMAIL = currentAgent.Settings.TWITTER_EMAIL
	agentData.Settings.TWITTER_PASSWORD = currentAgent.Settings.TWITTER_PASSWORD
	agentData.Settings.TWITTER_USERNAME = currentAgent.Settings.TWITTER_USERNAME

	// Create updated agent with the new data
	updatedAgent := &models.SupabaseAgent{
		ID:              agentID,
		UserID:          userID,
		Clients:         agentData.Clients,
		Adjectives:      agentData.Adjectives,
		Bio:             agentData.Bio,
		Knowledge:       agentData.Knowledge,
		Lore:            agentData.Lore,
		Style:           agentData.Style,
		Topics:          agentData.Topics,
		PostExamples:    agentData.PostExamples,
		Plugins:         agentData.Plugins,
		System:          agentData.System,
		ModelProvider:   agentData.ModelProvider,
		Name:            agentData.Name,
		LinkedIn:        agentData.LinkedIn,
		Website:         agentData.Website,
		Settings:        agentData.Settings,
		MessageExamples: agentData.MessageExamples,
		CreatedAt:       currentAgent.CreatedAt,
		UpdatedAt:       time.Now(),
	}

	// Update agent in Supabase
	if err := h.supabaseService.UpdateAgent(r.Context(), userID, agentID, *updatedAgent); err != nil {
		log.Printf("Failed to update agent in Supabase: %v", err)
		http.Error(w, fmt.Sprintf("Failed to update agent in Supabase: %v", err), http.StatusInternalServerError)
		return
	}

	log.Printf("Successfully updated agent %s in Supabase", agentID)

	if err := h.agentService.StopAgent(uid); err != nil {
		// Only log as warning if it's not a 404 (not found) error
		if !strings.Contains(err.Error(), "404") {
			log.Printf("Warning: Failed to stop agent: %v", err)
		} else {
			log.Printf("Agent was not running, proceeding with update")
		}
	}

	if len(agentData.Clients) > 0 {
		if err := h.agentService.StartAgent(uid, agentData, userID); err != nil {
			log.Printf("Failed to start agent with new configuration: %v", err)
			response := map[string]interface{}{
				"success": false,
				"message": fmt.Sprintf("Agent updated but failed to start: %v", err),
			}
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusPartialContent)
			json.NewEncoder(w).Encode(response)
			return
		}
		log.Printf("Successfully started agent with new configuration")
	} else {
		log.Printf("Agent has no clients configured, keeping it stopped")
	}

	response := map[string]interface{}{
		"success": true,
		"message": "Agent updated successfully",
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *UserAgentHandler) ListTemplates(w http.ResponseWriter, r *http.Request) {
	// TODO: Implement ListTemplates in Supabase service
	http.Error(w, "Not implemented", http.StatusNotImplemented)
}
