package agent

import (
	"agentapi/middleware"
	"agentapi/models"
	"agentapi/services/agents"
	"agentapi/services/supabase"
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
	agentIDs, err := h.supabaseService.GetUserAgentsIDs(context.Background(), userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user agents: %v", err)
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

	userInfo, err := h.supabaseService.GetUserInfo(r.Context(), user.ID)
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

	// get the user's agents
	usersAgents, err := h.supabaseService.GetAgents(r.Context(), []string{}, &user.ID)
	if err != nil {
		log.Printf("Failed to get user agents: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get user agents: %v", err), http.StatusInternalServerError)
		return
	}
	// make sure the agent is one of their's
	found := false
	for _, agent := range usersAgents {
		if agent.ID == agentID {
			found = true
			break
		}
	}
	if !found {
		log.Printf("Agent %s not found", agentID)
		http.Error(w, "Agent not found", http.StatusNotFound)
		return
	}

	agentIDs := make([]string, len(usersAgents))
	for i, agent := range usersAgents {
		agentIDs[i] = agent.ID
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
	if runningCount >= userInfo.AgentLimit {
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
		weeklyUsage, err := h.supabaseService.GetWeeklyAgentUsage(r.Context(), user.ID)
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
	for runningAgentID, isRunning := range runningAgents {
		if isRunning && runningAgentID == agentID {
			log.Printf("Agent %s is already running", agentID)
			http.Error(w, "Agent is already running", http.StatusForbidden)
			return
		}
	}

	// get the agent data
	agents, err := h.supabaseService.GetAgents(r.Context(), []string{agentID}, nil)
	if err != nil {
		log.Printf("Failed to get agent: %v", err)
		http.Error(w, fmt.Sprintf("Failed to get agent: %v", err), http.StatusInternalServerError)
		return
	}
	agentData := agents[0]

	directAgentData := models.DirectAgentData{
		Adjectives:      agentData.Adjectives,
		Bio:             agentData.Bio,
		Clients:         agentData.Clients,
		Knowledge:       agentData.Knowledge,
		TwitterAccounts: agentData.TwitterAccounts,
		Lore:            agentData.Lore,
		MessageExamples: [][]models.MessageExample{agentData.MessageExamples},
		ModelProvider:   agentData.ModelProvider,
		Name:            agentData.Name,
		Plugins:         agentData.Plugins,
		PostExamples:    agentData.PostExamples,
		Settings:        agentData.Settings,
		Style:           agentData.Style,
		System:          agentData.System,
		Topics:          agentData.Topics,
		Websites:        agentData.Websites,
		BehaviorLimits:  agentData.BehaviorLimits,
	}

	// start the agent
	err = h.agentService.StartAgent(uid, directAgentData, user.ID)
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
