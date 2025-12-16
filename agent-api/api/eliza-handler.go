package api

import (
	"agentapi/middleware"
	"agentapi/models"
	service "agentapi/services"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gorilla/mux"
)

type ElizaHandler struct {
	elizaService *service.ElizaService
}

func NewElizaHandler(elizaService *service.ElizaService) *ElizaHandler {
	return &ElizaHandler{
		elizaService: elizaService,
	}
}

func (h *ElizaHandler) GetAgentStatus(w http.ResponseWriter, r *http.Request) {
	// if no agentIds query param is provided, we will get status of all agents for that user
	queryParams := r.URL.Query()
	agentIds := queryParams.Get("agentIds")

	if agentIds != "" {
		agentIdsArray := strings.Split(agentIds, ",")
		if len(agentIdsArray) == 0 {
			http.Error(w, "No agentIds provided", http.StatusBadRequest)
			return
		}

		response, err := h.elizaService.GetAgentStatus(agentIdsArray, "")
		if err != nil {
			http.Error(w, "Failed to get agent status", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Write(response)
	} else {
		user := middleware.GetAuthUser(r)
		if user == nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}

		if user.ID == "" {
			log.Println("User ID not found, ??? This shouldn't ever happen")
			http.Error(w, "User ID not found", http.StatusInternalServerError)
			return
		}

		response, err := h.elizaService.GetAgentStatus([]string{}, user.ID)
		if err != nil {
			http.Error(w, "Failed to get agent status", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Write(response)
	}
}

func (h *ElizaHandler) StartAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]
	fmt.Println("Starting agent: ", agentID)

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.StartAgent(agentID)
	if err != nil {
		if strings.Contains(err.Error(), "ACCOUNT_BLOCKED") {
			http.Error(w, "ACCOUNT_BLOCKED", http.StatusUnauthorized)
			return
		}

		fmt.Println("Failed to start agent with eliza: ", err)

		// Check if it's a concurrent limit error
		if strings.Contains(err.Error(), "Concurrent agent limit reached") {
			// Extract the message part after the colon if present
			errorMessage := "You are able to run 1 concurrent agent at a time on your plan - upgrade to run more."
			parts := strings.SplitN(err.Error(), ": ", 2)
			if len(parts) > 1 {
				errorMessage = parts[1]
			}

			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			json.NewEncoder(w).Encode(map[string]interface{}{
				"success": false,
				"error":   "Concurrent agent limit reached",
				"message": errorMessage,
			})
			return
		}

		// For other errors, return generic message
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"success": false,
			"error":   "Failed to start agent",
			"message": "Please try again later",
		})
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) StopAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.StopAgent(agentID)
	if err != nil {
		fmt.Println("Failed to stop agent with eliza: ", err)
		http.Error(w, "Failed to stop agent", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) ValidateCredentials(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		Client     string      `json:"client"`
		Username   string      `json:"username"`
		Password   string      `json:"password"`
		Email      string      `json:"email"`
		CookieData interface{} `json:"cookieData,omitempty"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}

	if requestData.Client != "twitter" {
		http.Error(w, "Invalid client", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	err = h.elizaService.ValidateCredentials(requestData.Client, requestData.Username, requestData.Password, requestData.Email, user.ID, requestData.CookieData)
	if err != nil {

		fmt.Println("Error: ", err)
		// check if it an error code from the eliza service
		if strings.Contains(err.Error(), "ACCOUNT_BLOCKED") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("ACCOUNT_BLOCKED"))
			return
		}
		if strings.Contains(err.Error(), "ACCOUNT_NOT_FOUND") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("ACCOUNT_NOT_FOUND"))
			return
		}
		if strings.Contains(err.Error(), "WRONG_PASSWORD") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("WRONG_PASSWORD"))
			return
		}
		if strings.Contains(err.Error(), "PASSKEY_VERIFICATION_ON") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("PASSKEY_VERIFICATION_ON"))
			return
		}
		if strings.Contains(err.Error(), "INVALID_COOKIES") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("INVALID_COOKIES"))
			return
		}
		if strings.Contains(err.Error(), "COOKIE_VALIDATION_FAILED") {
			w.WriteHeader(http.StatusInternalServerError)
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("COOKIE_VALIDATION_FAILED"))
			return
		}

		fmt.Println("Failed to validate credentials", err)
		http.Error(w, "Failed to validate credentials", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) RestartAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.RestartAgent(agentID)
	if err != nil {
		fmt.Println("Failed to restart agent with eliza: ", err)
		http.Error(w, "Failed to restart agent", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) ApproveAction(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	actionID := vars["id"]

	if actionID == "" {
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		Time           interface{}            `json:"time"`
		LengthOverride *models.LengthOverride `json:"lengthOverride"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}

	// Handle different time types
	var timeType string
	var scheduledTime *time.Time

	switch v := requestData.Time.(type) {
	case string:
		if v == "instant" || v == "auto" {
			timeType = v
		} else {
			// Try to parse as date string (various formats)
			var parsedTime time.Time
			var parseErr error

			// Try RFC3339 format first (ISO 8601)
			if parsedTime, parseErr = time.Parse(time.RFC3339, v); parseErr != nil {
				// Try RFC3339 without timezone
				if parsedTime, parseErr = time.Parse("2006-01-02T15:04:05", v); parseErr != nil {
					// Try with milliseconds
					if parsedTime, parseErr = time.Parse("2006-01-02T15:04:05.000Z", v); parseErr != nil {
						http.Error(w, "Invalid time format", http.StatusBadRequest)
						return
					}
				}
			}

			timeType = "schedule"
			scheduledTime = &parsedTime
		}
	case nil:
		// Default to instant if no time specified
		timeType = "instant"
	default:
		http.Error(w, "Invalid time type", http.StatusBadRequest)
		return
	}

	finalScheduledTime, err := h.elizaService.ApproveActionWithScheduling(actionID, timeType, scheduledTime, requestData.LengthOverride)
	if err != nil {
		fmt.Println("Failed to approve action with eliza: ", err)
		http.Error(w, "Failed to approve action", http.StatusInternalServerError)
		return
	}

	response := map[string]interface{}{
		"success": true,
	}

	if finalScheduledTime != nil {
		response["postAt"] = finalScheduledTime.Format(time.RFC3339)
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(response)
}

func (h *ElizaHandler) RegenerateAction(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	actionID := vars["id"]

	if actionID == "" {
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		LengthOverride *models.LengthOverride `json:"lengthOverride"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}

	// Call the service to regenerate action content
	action, err := h.elizaService.RegenerateActionContent(actionID, requestData.LengthOverride)
	if err != nil {
		fmt.Println("Failed to regenerate action content: ", err)
		http.Error(w, fmt.Sprintf("Failed to regenerate action content: %v", err), http.StatusInternalServerError)
		return
	}

	response := map[string]interface{}{
		"success": true,
		"action":  action,
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(response)
}

func (h *ElizaHandler) RejectAction(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	actionID := vars["id"]

	if actionID == "" {
		fmt.Println("Action ID is required")
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusInternalServerError)
		return
	}

	var requestData struct {
		RejectionReason string `json:"rejectionReason,omitempty"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusInternalServerError)
			return
		}
	}

	err = h.elizaService.RejectAction(actionID, requestData.RejectionReason)
	if err != nil {
		fmt.Println("Failed to reject action with eliza: ", err)
		http.Error(w, "Failed to reject action", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) FlagAction(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil || user.ID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	actionID := vars["id"]
	if actionID == "" {
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		Reason string `json:"reason"`
	}

	if len(body) > 0 {
		if err := json.Unmarshal(body, &requestData); err != nil {
			http.Error(w, "Failed to parse request body", http.StatusBadRequest)
			return
		}
	}

	reason := strings.TrimSpace(requestData.Reason)
	if len(reason) > 1500 {
		http.Error(w, "Reason too long (max 1500 characters)", http.StatusBadRequest)
		return
	}

	if err := h.elizaService.FlagAction(actionID, user.ID, reason); err != nil {
		fmt.Println("Failed to flag action: ", err)
		http.Error(w, "Failed to flag action", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
	})
}

func (h *ElizaHandler) ResolveFlaggedAction(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil || user.ID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	vars := mux.Vars(r)
	actionID := vars["id"]
	if actionID == "" {
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		Resolution       string `json:"resolution"`
		ResolutionReason string `json:"resolutionReason"`
	}

	if len(body) > 0 {
		if err := json.Unmarshal(body, &requestData); err != nil {
			http.Error(w, "Failed to parse request body", http.StatusBadRequest)
			return
		}
	}

	resolution := strings.TrimSpace(strings.ToLower(requestData.Resolution))
	if resolution == "" {
		resolution = "pending"
	}

	if resolution != "pending" {
		http.Error(w, "Invalid resolution type", http.StatusBadRequest)
		return
	}

	if len(requestData.ResolutionReason) > 1500 {
		http.Error(w, "Resolution reason too long (max 1500 characters)", http.StatusBadRequest)
		return
	}

	if err := h.elizaService.ResolveFlaggedAction(actionID, user.ID, resolution, requestData.ResolutionReason); err != nil {
		fmt.Println("Failed to resolve flagged action: ", err)
		http.Error(w, "Failed to resolve flagged action", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
	})
}

func (h *ElizaHandler) CancelScheduledAction(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	actionID := vars["id"]

	if actionID == "" {
		fmt.Println("Action ID is required")
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.CancelScheduledAction(actionID)
	if err != nil {
		fmt.Printf("Failed to cancel scheduled action %s: %v\n", actionID, err)

		// Provide specific error responses based on the error type
		errorMsg := err.Error()
		if strings.Contains(errorMsg, "action not found") {
			http.Error(w, "Action not found", http.StatusNotFound)
			return
		}
		if strings.Contains(errorMsg, "not scheduled") {
			http.Error(w, errorMsg, http.StatusBadRequest)
			return
		}
		if strings.Contains(errorMsg, "scheduled for the past") {
			http.Error(w, "Action was scheduled in the past and may have already executed", http.StatusGone)
			return
		}

		// Generic server error for database issues
		http.Error(w, "Failed to cancel scheduled action", http.StatusInternalServerError)
		return
	}

	// Return success response with confirmation
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Action cancelled successfully",
	})
}

func (h *ElizaHandler) HandleLinkedInWebhook(w http.ResponseWriter, r *http.Request) {

	vars := mux.Vars(r)
	jobId := vars["id"]

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusInternalServerError)
		return
	}

	brightDataSecret := os.Getenv("BRIGHT_DATA_WEBHOOK_SECRET")
	if brightDataSecret == "" {
		fmt.Println("BRIGHT_DATA_WEBHOOK_SECRET not found in env")
		http.Error(w, "BRIGHT_DATA_WEBHOOK_SECRET not found in env", http.StatusInternalServerError)
		return
	}

	// just check auth header and if valid, forward to sigma engine
	authHeader := r.Header.Get("authorization")
	if authHeader != brightDataSecret {
		fmt.Println("Invalid auth header", authHeader)
		http.Error(w, "Invalid auth header", http.StatusUnauthorized)
		return
	}

	err = h.elizaService.HandleLinkedInWebhook(body, r.URL.Path, jobId)
	if err != nil {
		fmt.Println("Failed to handle LinkedIn webhook: ", err)
		http.Error(w, "Failed to handle LinkedIn webhook", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) StartDirectChat(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	// Get user from middleware
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	if user.ID == "" {
		log.Println("User ID not found, ??? This shouldn't ever happen")
		http.Error(w, "User ID not found", http.StatusInternalServerError)
		return
	}

	// Read request body for lead context
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.StartDirectChat(agentID, user.ID, body)
	if err != nil {
		fmt.Println("Failed to start direct chat: ", err)
		// Check if the error is about an already running client
		if err.Error() == "failed to start direct chat: {\"success\":false,\"error\":\"Direct client already running\",\"message\":\"A direct chat session is already active for this agent\"}" {
			// Return a more graceful response
			http.Error(w, "A direct chat session is already active. Please wait a moment and try again.", http.StatusConflict)
			return
		}
		http.Error(w, "Failed to start direct chat", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write(response)
}

func (h *ElizaHandler) GenerateOnboardingPosts(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	// For service-to-service calls, we skip user authentication and proceed directly
	// The request is already authenticated by ElizaAuthMiddleware with service token
	// The Sigma Engine will handle any necessary validations

	response, err := h.elizaService.GenerateOnboardingPosts(body)
	if err != nil {
		fmt.Println("Failed to generate onboarding posts: ", err)
		http.Error(w, "Failed to generate onboarding posts", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) StopDirectChat(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	// Check for force parameter
	force := r.URL.Query().Get("force") == "true"

	response, err := h.elizaService.StopDirectChat(agentID, force)
	if err != nil {
		fmt.Println("Failed to stop direct chat: ", err)
		http.Error(w, "Failed to stop direct chat", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) GenerateOnboardingReplies(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	// For service-to-service calls, we skip user authentication and proceed directly
	// The request is already authenticated by ElizaAuthMiddleware with service token
	// The Sigma Engine will handle any necessary validations

	response, err := h.elizaService.GenerateOnboardingReplies(body)
	if err != nil {
		fmt.Println("Failed to generate onboarding replies: ", err)
		http.Error(w, "Failed to generate onboarding replies", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) GetDirectChatStatus(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.GetDirectChatStatus(agentID)
	if err != nil {
		fmt.Println("Failed to get direct chat status: ", err)
		http.Error(w, "Failed to get direct chat status", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) ProcessOnboardingFeedback(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	// Get user from middleware
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	if user.ID == "" {
		log.Println("User ID not found, ??? This shouldn't ever happen")
		http.Error(w, "User ID not found", http.StatusInternalServerError)
		return
	}

	// Otherwise, use the original onboarding feedback endpoint
	response, err := h.elizaService.ProcessOnboardingFeedback(body)
	if err != nil {
		fmt.Println("Failed to process onboarding feedback: ", err)
		http.Error(w, "Failed to process onboarding feedback", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) StartLinkedInScraping(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		LinkedinUrl string `json:"linkedinUrl"`
		AgentId     string `json:"agentId"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}

	if requestData.LinkedinUrl == "" {
		http.Error(w, "LinkedIn URL is required", http.StatusBadRequest)
		return
	}

	fmt.Printf("[AGENT-API] Received LinkedIn scraping request - linkedinUrl: %s, agentId: %s\n", requestData.LinkedinUrl, requestData.AgentId)

	response, err := h.elizaService.StartLinkedInScraping(requestData.LinkedinUrl, requestData.AgentId)
	if err != nil {
		fmt.Println("Failed to start LinkedIn scraping: ", err)
		http.Error(w, "Failed to start LinkedIn scraping", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) CreatePost(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		AgentId                   string   `json:"agentId"`
		Context                   string   `json:"text"`
		ImageIds                  []string `json:"imageIds"`
		VideoIds                  []string `json:"videoIds"`
		GenerateVariations        bool     `json:"generateVariations"`
		ActionId                  string   `json:"actionId"`
		Subreddit                 string   `json:"subreddit"`
		GenerateAIImages          bool     `json:"generateAIImages"`
		AiImageCount              int      `json:"aiImageCount"`
		AiImageModel              string   `json:"aiImageModel"`
		CustomImagePrompt         string   `json:"customImagePrompt"`
		KnowledgeGroundingEnabled *bool    `json:"knowledgeGroundingEnabled"`
		KnowledgeGroundingMode    string   `json:"knowledgeGroundingMode"`
		EphemeralContext          string   `json:"ephemeralContext"`
		UrlContext                string   `json:"urlContext"`
	}

	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}

		// Log ephemeral context if present
		if requestData.EphemeralContext != "" {
			fmt.Printf("[CreatePost] Received ephemeral context: %s\n", requestData.EphemeralContext)
		}
		// Log URL context if present
		if requestData.UrlContext != "" {
			fmt.Printf("[CreatePost] Received URL context (length: %d)\n", len(requestData.UrlContext))
		}
		// Log video IDs if present
		if len(requestData.VideoIds) > 0 {
			fmt.Printf("[CreatePost] Received %d video ID(s): %v\n", len(requestData.VideoIds), requestData.VideoIds)
		}
	}

	response, err := h.elizaService.CreatePost(
		requestData.AgentId,
		requestData.Context,
		requestData.ImageIds,
		requestData.VideoIds,
		requestData.GenerateVariations,
		requestData.ActionId,
		requestData.Subreddit,
		requestData.GenerateAIImages,
		requestData.AiImageCount,
		requestData.AiImageModel,
		requestData.CustomImagePrompt,
		requestData.KnowledgeGroundingEnabled,
		requestData.KnowledgeGroundingMode,
		requestData.EphemeralContext,
		requestData.UrlContext,
	)
	if err != nil {
		fmt.Println("Failed to create post: ", err)
		http.Error(w, "Failed to create post", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// ExtractLeads extracts leads from agent actions via Sigma Engine
func (h *ElizaHandler) ExtractLeads(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentId := vars["agentId"]

	if agentId == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	response, err := h.elizaService.ExtractLeads(agentId, user.ID)
	if err != nil {
		log.Printf("Failed to extract leads: %v", err)
		http.Error(w, "Failed to extract leads", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// EnrichLead enriches a lead via Sigma Engine
func (h *ElizaHandler) EnrichLead(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.EnrichLead(body, user.ID)
	if err != nil {
		log.Printf("Failed to enrich lead: %v", err)
		http.Error(w, "Failed to enrich lead", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) GenerateReplyVariations(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}
	var requestData struct {
		AgentId         string `json:"agentId"`
		ActionId        string `json:"actionId"`
		ExistingContent string `json:"existingContent"`
	}
	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}
	response, err := h.elizaService.GenerateReplyVariations(requestData.AgentId, requestData.ActionId, requestData.ExistingContent)
	if err != nil {
		fmt.Println("Failed to generate reply variations: ", err)
		http.Error(w, "Failed to generate reply variations", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// GetLeadStatus gets lead enrichment status via Sigma Engine
func (h *ElizaHandler) GetLeadStatus(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	leadId := vars["leadId"]

	if leadId == "" {
		http.Error(w, "Lead ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	response, err := h.elizaService.GetLeadStatus(leadId, user.ID)
	if err != nil {
		log.Printf("Failed to get lead status: %v", err)
		http.Error(w, "Failed to get lead status", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// GetLeadSalesProfile gets sales intelligence profile for a lead
func (h *ElizaHandler) GetLeadSalesProfile(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	leadId := vars["leadId"]
	if leadId == "" {
		http.Error(w, "Lead ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	response, err := h.elizaService.GetLeadSalesProfile(leadId, user.ID)
	if err != nil {
		log.Printf("Failed to get lead sales profile: %v", err)
		http.Error(w, "Failed to get lead sales profile", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// SearchLeadMemories searches lead memories for sales intelligence
func (h *ElizaHandler) SearchLeadMemories(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	leadId := vars["leadId"]
	if leadId == "" {
		http.Error(w, "Lead ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.SearchLeadMemories(leadId, body, user.ID)
	if err != nil {
		log.Printf("Failed to search lead memories: %v", err)
		http.Error(w, "Failed to search lead memories", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) GenerateQuoteVariations(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}
	var requestData struct {
		AgentId         string `json:"agentId"`
		ActionId        string `json:"actionId"`
		ExistingContent string `json:"existingContent"`
	}
	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}
	response, err := h.elizaService.GenerateQuoteVariations(requestData.AgentId, requestData.ActionId, requestData.ExistingContent)
	if err != nil {
		fmt.Println("Failed to generate quote variations: ", err)
		http.Error(w, "Failed to generate quote variations", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) RewriteText(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestData struct {
		SelectedText string `json:"selectedText"`
		FullText     string `json:"fullText"`
		Context      string `json:"context"`
		CustomPrompt string `json:"customPrompt"`
	}
	if len(body) > 0 {
		err = json.Unmarshal(body, &requestData)
		if err != nil {
			fmt.Println("Failed to unmarshal request body", err)
			http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
			return
		}
	}
	response, err := h.elizaService.RewriteText(requestData.SelectedText, requestData.FullText, requestData.Context, requestData.CustomPrompt)
	if err != nil {
		fmt.Println("Failed to rewrite text: ", err)
		http.Error(w, "Failed to rewrite text", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// GenerateRedditPostTitle generates a personable Reddit title from an article URL
func (h *ElizaHandler) GenerateRedditPostTitle(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.GenerateRedditPostTitle(body)
	if err != nil {
		log.Printf("Failed to generate Reddit post title: %v", err)
		http.Error(w, "Failed to generate Reddit post title", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// GenerateSubredditSuggestions generates personalized subreddit suggestions for an agent
func (h *ElizaHandler) GenerateSubredditSuggestions(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.GenerateSubredditSuggestions(body)
	if err != nil {
		log.Printf("Failed to generate subreddit suggestions: %v", err)
		http.Error(w, "Failed to generate subreddit suggestions", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}
