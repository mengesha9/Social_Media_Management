package agent

import (
	"agentapi/api/client"
	"agentapi/middleware"
	"agentapi/services/agents"
	"agentapi/services/supabase"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	_ "time/tzdata"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
)

type UserAgentHandler struct {
	agentService    agents.AgentService
	supabaseService *supabase.AgentService
	apiClient       *client.Client
}

func NewUserAgentHandler(agentService agents.AgentService, supabaseService *supabase.AgentService) *UserAgentHandler {
	apiClient, err := client.NewClient()
	if err != nil {
		log.Printf("Warning: Failed to create API client: %v", err)
	}

	return &UserAgentHandler{
		agentService:    agentService,
		supabaseService: supabaseService,
		apiClient:       apiClient,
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
	// First get all agents for this user from Express API
	user, err := h.apiClient.GetUser(context.Background(), userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user: %v", err)
	}

	// If no agents found, return empty list
	if user.Agents == nil || len(*user.Agents) == 0 {
		return []string{}, nil
	}

	agentIDs := make([]string, len(*user.Agents))
	for i, agent := range *user.Agents {
		agentIDs[i] = agent.Id.String()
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

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	uid, err := uuid.Parse(agentID)
	if err != nil {
		http.Error(w, fmt.Sprintf("Invalid agent ID: %v", err), http.StatusBadRequest)
		return
	}

	// Get user info from Express API
	expressUser, err := h.apiClient.GetUser(r.Context(), user.ID)

	if err != nil {
		log.Printf("Failed to get user info from Express API: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get user info: %v", err), http.StatusInternalServerError)
		return
	}

	// make sure user is monthly
	if expressUser.Plan != "monthly" {
		log.Printf("User is not a monthly user")
		http.Error(w, "User is not a monthly user", http.StatusForbidden)
		return
	}

	// now make sure the user owns the agent

	found := false
	for _, agent := range *expressUser.Agents {
		if agent.Id.String() == agentID {
			found = true
			break
		}
	}
	if !found {
		log.Printf("User does not own agent %s", agentID)
		http.Error(w, "User does not own agent", http.StatusForbidden)
		return
	}

	agentIDs := make([]string, len(*expressUser.Agents))
	for i, agent := range *expressUser.Agents {
		agentIDs[i] = agent.Id.String()
	}

	runningAgents, err := h.agentService.GetAgentStatus(agentIDs)
	if err != nil {
		log.Printf("Failed to get agent statuses: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent statuses: %v", err), http.StatusInternalServerError)
		return
	}

	// count running agents
	runningCount := 0
	for _, isRunning := range runningAgents {
		if isRunning {
			runningCount++
		}
	}

	// check if they have reached their limit
	if runningCount >= expressUser.AgentLimit {
		log.Printf("Agent concurrency limit reached")
		http.Error(w, "Agent concurrency limit reached", http.StatusForbidden)
		return
	}

	// check if agent is already running
	for runningAgentID, isRunning := range runningAgents {
		if isRunning && runningAgentID == agentID {
			log.Printf("Agent %s is already running", agentID)
			http.Error(w, "Agent is already running", http.StatusForbidden)
			return
		}
	}

	// agent is good to go, so lets get its data and then start it
	// get agents data from express api
	expressAgent, err := h.apiClient.GetAgent(r.Context(), agentID)
	if err != nil {
		log.Printf("Failed to get agent: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}

	// start the agent
	err = h.agentService.StartAgent(uid, expressAgent, user.ID)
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
