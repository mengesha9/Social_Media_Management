package agent

import (
	"agentapi/models"
	"agentapi/services/agents"
	"agentapi/services/scraper"
	"agentapi/services/supabase"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"
	_ "time/tzdata"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
)

type UserAgentHandler struct {
	agentService    agents.AgentService
	supabaseService *supabase.AgentService
}

func NewUserAgentHandler(agentService agents.AgentService, supabaseService *supabase.AgentService) *UserAgentHandler {
	return &UserAgentHandler{
		agentService:    agentService,
		supabaseService: supabaseService,
	}
}

// This function can take either agentIds=, userId=, or no query param,
// TODO: if no query param is provided, it will return a list of all running agents on server
// if userId= is provided, it will return a list of all running agents for that user
// if agentIds= is provided, it will return a list of the statuses of the agents with the ids in the list
func (h *UserAgentHandler) GetUserAgentStatus(w http.ResponseWriter, r *http.Request) {
	log.Printf("Getting status of agents")

	agentIDs := r.URL.Query().Get("agentIds")
	userId := r.URL.Query().Get("userId")

	if agentIDs == "" && userId == "" {
		log.Printf("No agent or user IDs provided, getting status of all agents: !!! NOT IMPLEMENTED")
		http.Error(w, "No agent or user IDs provided, getting status of all agents: !!! NOT IMPLEMENTED", http.StatusBadRequest)
		return
	}

	if agentIDs != "" {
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

	if userId != "" {
		agentStatuses, err := h.getUsersRunningAgents(userId)
		if err != nil {
			log.Printf("Failed to get agent statuses: %v", err)
			http.Error(w, fmt.Sprintf("Failed to get agent statuses: %v", err), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(agentStatuses)
	}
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

	userInfo, err := h.supabaseService.GetUserInfo(r.Context(), userID)
	if err != nil {
		log.Printf("Failed to get user info: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get user info: %v", err), http.StatusInternalServerError)
		return
	}

	if userInfo.Plan == "free" {
		// get the number of agents the user has
		userAgents, err := h.supabaseService.GetUserAgents(r.Context(), userID)
		if err != nil {
			log.Printf("Failed to get user agents: %v", err)
			http.Error(w, fmt.Sprintf("Failed to get user agents: %v", err), http.StatusInternalServerError)
			return
		}
		if len(userAgents) >= 3 {
			log.Printf("Free user attempting to create agent")
			http.Error(w, "Free users cannot create more than 3 agents", http.StatusForbidden)
			return
		}
	}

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

	// We are not starting the agent in eliza, b/c we want to allow users to create agents even if they have 1 running and a limit of 1
	// they can always just press the big purple button to start the agent on the redirect dashboard
	// if err := h.agentService.StartAgent(agentID, agentData, userID); err != nil {
	// 	log.Printf("Failed to start agent in Eliza: %v", err)
	// 	response := map[string]interface{}{
	// 		"success": false,
	// 		"agentId": agentID.String(),
	// 		"message": fmt.Sprintf("Agent created but failed to start: %v", err),
	// 	}
	// 	w.Header().Set("Content-Type", "application/json")
	// 	w.WriteHeader(http.StatusPartialContent)
	// 	json.NewEncoder(w).Encode(response)
	// 	return
	// }

	// log.Printf("Successfully started agent in Eliza")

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
	// TODO: not implemented yet
	w.WriteHeader(http.StatusNoContent)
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

// StopUserAgent handles the request to stop a user agent
func (h *UserAgentHandler) StopUserAgent(w http.ResponseWriter, r *http.Request) {
	// Extract agent ID from URL parameters
	vars := mux.Vars(r)
	agentID := vars["id"]

	// Parse the agent ID into a UUID
	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	// check if agent is already stopped
	agentStatus, err := h.agentService.GetAgentStatus([]string{agentID})
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get agent status: %v", err), http.StatusInternalServerError)
		return
	}
	if !agentStatus[agentID] {
		log.Printf("Agent %s is not running, nothing to stop", agentID)
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{
			"status":  "success",
			"message": "Agent is not running",
		})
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

// getUsersRunningAgents returns a list of running agent IDs for a given user
func (h *UserAgentHandler) getUsersRunningAgents(userID string) ([]string, error) {
	// First get all agents for this user from Supabase
	agents, err := h.supabaseService.GetUserAgents(context.Background(), userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user agents: %v", err)
	}

	// Extract agent IDs
	agentIDs := make([]string, len(agents))
	for i, agent := range agents {
		agentIDs[i] = agent.ID
	}

	// If no agents found, return empty list
	if len(agentIDs) == 0 {
		return []string{}, nil
	}

	// Get status of all agents
	agentStatuses, err := h.agentService.GetAgentStatus(agentIDs)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent statuses: %v", err)
	}

	// Filter to only running agents
	runningAgents := []string{}
	for agentID, isRunning := range agentStatuses {
		if isRunning {
			runningAgents = append(runningAgents, agentID)
		}
	}

	return runningAgents, nil
}

func (h *UserAgentHandler) StartUserAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	userID := r.Header.Get("X-User-ID")
	if userID == "" {
		log.Printf("No user ID found in request")
		http.Error(w, "User ID not found in request", http.StatusUnauthorized)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	userInfo, err := h.supabaseService.GetUserInfo(r.Context(), userID)
	if err != nil {
		log.Printf("Failed to get user info: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get user info: %v", err), http.StatusInternalServerError)
		return
	}

	// check if user is free
	if userInfo.Plan == "free" {
		log.Printf("Free user attempting to start agent")
		http.Error(w, "Free users cannot start agents", http.StatusForbidden)
		return
	}

	// get their running agents
	runningAgents, err := h.getUsersRunningAgents(userID)
	if err != nil {
		log.Printf("Failed to check running agents: %v", err)
		http.Error(w, fmt.Sprintf("Failed to check running agents: %v", err), http.StatusInternalServerError)
		return
	}

	// check if they have reached their limit
	if len(runningAgents) >= userInfo.AgentLimit {
		log.Printf("Agent concurrency limit reached")
		http.Error(w, "Agent concurrency limit reached", http.StatusForbidden)
		return
	}

	// disabled for now, but hourly users can only start agents between 9 AM and 5 PM
	if userInfo.Plan == "hourly" {
		// use the current time, and the users timezone to get the time for the user
		loc, err := time.LoadLocation(userInfo.Timezone)
		if err != nil {
			log.Printf("Failed to load timezone: %v", err)
			http.Error(w, fmt.Sprintf("Failed to load timezone: %v", err), http.StatusInternalServerError)
			return
		}
		userTime := time.Now().In(loc)
		hour := userTime.Hour()
		// Check if current time is between 9 AM and 5 PM
		if hour < 9 || hour >= 17 {
			log.Printf("Hourly user attempting to start agent outside allowed hours (9 AM - 5 PM). Users time is %v.", hour)
			http.Error(w, "Hourly users can only start agents between 9 AM and 5 PM", http.StatusForbidden)
			return
		}

		// check if they have hit their limit for agent usage limit of 40 hours per week
		weeklyUsage, err := h.supabaseService.GetWeeklyAgentUsage(r.Context(), userID)
		if err != nil {
			log.Printf("Failed to get weekly agent usage: %v", err)
			http.Error(w, fmt.Sprintf("Failed to get weekly agent usage: %v", err), http.StatusInternalServerError)
			return
		}
		if weeklyUsage >= 40*60 {
			log.Printf("Agent usage limit reached")
			http.Error(w, "Agent usage limit reached", http.StatusForbidden)
			return
		}
	}

	// check if agent is already running
	for _, runningAgentID := range runningAgents {
		if runningAgentID == agentID {
			log.Printf("Agent %s is already running", agentID)
			http.Error(w, "Agent is already running", http.StatusForbidden)
			return
		}
	}

	// get the agent data
	agentData, err := h.supabaseService.GetAgent(r.Context(), agentID)
	if err != nil {
		log.Printf("Failed to get agent: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	directAgentData := models.DirectAgentData{
		Adjectives:      agentData.Adjectives,
		Bio:             agentData.Bio,
		Clients:         agentData.Clients,
		Knowledge:       agentData.Knowledge,
		LinkedIn:        agentData.LinkedIn,
		Lore:            agentData.Lore,
		MessageExamples: agentData.MessageExamples,
		ModelProvider:   agentData.ModelProvider,
		Name:            agentData.Name,
		Plugins:         agentData.Plugins,
		PostExamples:    agentData.PostExamples,
		Settings:        agentData.Settings,
		Style:           agentData.Style,
		System:          agentData.System,
		Topics:          agentData.Topics,
		Website:         agentData.Website,
		BehaviorLimits:  agentData.BehaviorLimits,
	}

	// start the agent
	err = h.agentService.StartAgent(uid, directAgentData, userID)
	if err != nil {
		log.Printf("Failed to start agent: %v", err)
		http.Error(w, fmt.Sprintf("Failed to start agent: %v", err), http.StatusInternalServerError)
		return
	}

	// return success
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "success",
		"message": "Agent started successfully",
	})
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

	// Get user's plan from Supabase
	userInfo, err := h.supabaseService.GetUserInfo(r.Context(), userID)
	if err != nil {
		log.Printf("Failed to get user info: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get user info: %v", err), http.StatusInternalServerError)
		return
	}

	if userInfo.Plan == "free" {
		log.Printf("Free user attempting to start agent")
		http.Error(w, "Free users cannot start agents", http.StatusForbidden)
		return
	}

	// Check time restrictions for hourly users
	if userInfo.Plan == "hourly" {
		// now := time.Now().Local()
		// hour := now.Hour()

		// // Check if current time is between 9 AM and 5 PM
		// if hour < 9 || hour >= 17 {
		// 	log.Printf("Hourly user attempting to start agent outside allowed hours (9 AM - 5 PM)")
		// 	http.Error(w, "Hourly users can only start agents between 9 AM and 5 PM", http.StatusForbidden)
		// 	return
		// }
	}

	runningAgents, err := h.getUsersRunningAgents(userID)
	if err != nil {
		log.Printf("Failed to check running agents: %v", err)
		http.Error(w, fmt.Sprintf("Failed to check running agents: %v", err), http.StatusInternalServerError)
		return
	}

	// If there are running agents and none of them is the current agent being updated
	if len(runningAgents) >= userInfo.AgentLimit {
		isCurrentAgentRunning := false
		for _, runningAgentID := range runningAgents {
			if runningAgentID == agentID {
				isCurrentAgentRunning = true
				break
			}
		}

		if !isCurrentAgentRunning {
			log.Printf("Agent concurrency limit reached")
			http.Error(w, "Agent concurrency limit reached", http.StatusForbidden)
			return
		}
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

	// get initial analytics for the agent
	job := scraper.RawAnalyticsJob{
		AgentID:   agentID,
		Username:  currentAgent.Settings.TWITTER_USERNAME,
		TimeRange: "30d",
	}
	_, err = h.supabaseService.SubmitRawAnalyticsJob(job)
	if err != nil {
		log.Printf("Failed to get initial analytics: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get initial analytics: %v", err), http.StatusInternalServerError)
		return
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

func (h *UserAgentHandler) UpdateBehaviorSettings(w http.ResponseWriter, r *http.Request) {
	log.Printf("Received request to update behavior settings")
	agentID := mux.Vars(r)["id"]
	if agentID == "" {
		log.Printf("No agent ID found in request")
		http.Error(w, "Agent ID not provided", http.StatusBadRequest)
		return
	}

	behaviorSettings := models.IncomingBehaviorSettings{}
	if err := json.NewDecoder(r.Body).Decode(&behaviorSettings); err != nil {
		log.Printf("Failed to decode request body: %v", err)
		http.Error(w, fmt.Sprintf("Failed to decode request body: %v", err), http.StatusBadRequest)
		return
	}

	behaviorSettingsBytes, err := json.Marshal(behaviorSettings)
	if err != nil {
		log.Printf("Failed to marshal behavior settings: %v", err)
		http.Error(w, fmt.Sprintf("Failed to marshal behavior settings: %v", err), http.StatusInternalServerError)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		log.Printf("Invalid agent ID format: %v", err)
		http.Error(w, fmt.Sprintf("Invalid agent ID format: %v", err), http.StatusBadRequest)
		return
	}

	elizaResp, err := http.Post("http://eliza:3000/update/"+uid.String()+"/behavior-settings", "application/json", bytes.NewBuffer(behaviorSettingsBytes))
	if err != nil {
		log.Printf("error sending tweet to Eliza: %v", err)
	}
	defer elizaResp.Body.Close()

	if elizaResp.StatusCode != 200 {
		log.Printf("error response from Eliza: %d", elizaResp.StatusCode)
	}

	response := map[string]interface{}{
		"success": true,
		"message": "Behavior settings updated successfully",
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
