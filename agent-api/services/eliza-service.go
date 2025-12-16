package service

import (
	"agentapi/models"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"strings"
	"sync"
	"time"
)

type ScheduledAction struct {
	ActionID string
	Timer    *time.Timer
	Cancel   chan bool
}

type ElizaService struct {
	elizaSecret      string
	elizaApiUrl      string
	scheduledActions map[string]*ScheduledAction
	mutex            sync.RWMutex
	expressApiUrl    string
	expressSecret    string
}

func NewElizaService(elizaSecret string, elizaApiUrl string, expressApiUrl string, expressSecret string) *ElizaService {
	// Initialize random number generator
	rand.Seed(time.Now().UnixNano())

	return &ElizaService{
		elizaSecret:      elizaSecret,
		elizaApiUrl:      elizaApiUrl,
		scheduledActions: make(map[string]*ScheduledAction),
		mutex:            sync.RWMutex{},
		expressApiUrl:    expressApiUrl,
		expressSecret:    expressSecret,
	}
}

func (s *ElizaService) GetAgentStatus(agentIDs []string, userID string) ([]byte, error) {
	var url string
	if userID != "" {
		url = fmt.Sprintf("%s/api/agents/agent-status?userId=%s", s.elizaApiUrl, userID)
	} else {
		url = fmt.Sprintf("%s/api/agents/agent-status?agentIds=%s", s.elizaApiUrl, strings.Join(agentIDs, ","))
	}
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}

	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	return responseBody, nil
}

func (s *ElizaService) StartAgent(agentID string) error {
	url := fmt.Sprintf("%s/agents/start/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return err
	}

	var elizaStartResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaStartResponse)
	if err != nil {
		return err
	}

	if !elizaStartResponse.Success {
		// For concurrent limit errors, include the message in the error
		if elizaStartResponse.Error == "Concurrent agent limit reached" && elizaStartResponse.Message != "" {
			return fmt.Errorf("%s: %s", elizaStartResponse.Error, elizaStartResponse.Message)
		}
		return errors.New(elizaStartResponse.Error)
	}

	return nil
}

func (s *ElizaService) StopAgent(agentID string) error {
	url := fmt.Sprintf("%s/agents/stop/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return err
	}

	var elizaDeletionResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaDeletionResponse)
	if err != nil {
		return err
	}

	if !elizaDeletionResponse.Success {
		if elizaDeletionResponse.Message == "Agent not found" {
			fmt.Println("Agent not found")
			return nil
		}
		return errors.New(elizaDeletionResponse.Message)
	}

	return nil
}

func (s *ElizaService) ValidateCredentials(client string, username string, password string, email string, userId string, cookieData interface{}) error {
	url := fmt.Sprintf("%s/validate-credentials", s.elizaApiUrl)
	request, err := http.NewRequest("POST", url, nil)

	if err != nil {
		fmt.Println("Failed to create request", err)
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	body := map[string]interface{}{
		"client":   client,
		"username": username,
		"password": password,
		"email":    email,
		"userId":   userId,
	}

	// Add cookieData if provided
	if cookieData != nil {
		body["cookieData"] = cookieData
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		fmt.Println("Failed to marshal request body", err)
		return err
	}

	request.Body = io.NopCloser(bytes.NewBuffer(jsonData))

	response, err := http.DefaultClient.Do(request)
	if err != nil {
		fmt.Println("Failed to create request", err)
		return err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		fmt.Println("Failed to read response body", err)
		return err
	}

	var elizaValidateCredentialsResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaValidateCredentialsResponse)
	if err != nil {
		fmt.Println("Failed to unmarshal response body", err)
		return err
	}

	if !elizaValidateCredentialsResponse.Success {
		return errors.New(elizaValidateCredentialsResponse.Code)
	}

	return nil
}

func (s *ElizaService) RestartAgent(agentID string) error {
	url := fmt.Sprintf("%s/agents/restart/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return err
	}

	var elizaRestartResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaRestartResponse)
	if err != nil {
		return err
	}

	if !elizaRestartResponse.Success {
		return errors.New(elizaRestartResponse.Message)
	}

	return nil
}

func (s *ElizaService) ApproveAction(actionID string) error {
	url := fmt.Sprintf("%s/actions/approve/%s", s.elizaApiUrl, actionID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return err
	}

	var elizaApproveActionResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaApproveActionResponse)
	if err != nil {
		return err
	}

	if !elizaApproveActionResponse.Success {
		return errors.New(elizaApproveActionResponse.Message)
	}

	return nil
}

// validateOAuthForAction validates OAuth status before approving an action
func (s *ElizaService) validateOAuthForAction(actionID string) error {
	validateURL := fmt.Sprintf("%s/oauth/actions/validate-oauth/%s", s.elizaApiUrl, actionID)

	request, err := http.NewRequest("POST", validateURL, nil)
	if err != nil {
		return fmt.Errorf("failed to create OAuth validation request: %v", err)
	}

	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 10 * time.Second}
	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("OAuth validation request failed: %v", err)
	}
	defer response.Body.Close()

	// Handle specific OAuth error cases
	if response.StatusCode == 401 {
		return errors.New("OAuth re-authentication required")
	}

	if response.StatusCode != 200 {
		body, _ := io.ReadAll(response.Body)
		return fmt.Errorf("OAuth validation error (HTTP %d): %s", response.StatusCode, string(body))
	}

	return nil
}

func (s *ElizaService) ApproveActionWithScheduling(actionID string, timeType string, scheduledTime *time.Time, lengthOverride *models.LengthOverride) (*time.Time, error) {
	// Validate OAuth status first for all approval types
	err := s.validateOAuthForAction(actionID)
	if err != nil {
		return nil, fmt.Errorf("OAuth validation failed: %v", err)
	}

	// If length override is provided, regenerate content before approving
	if lengthOverride != nil {
		fmt.Printf("Regenerating action %s with length override: min=%d, max=%d\n", actionID, lengthOverride.Min, lengthOverride.Max)
		_, err := s.RegenerateActionContent(actionID, lengthOverride)
		if err != nil {
			return nil, fmt.Errorf("failed to regenerate content with length override: %v", err)
		}
	}

	switch timeType {
	case "instant":
		err := s.ApproveAction(actionID)
		return nil, err

	case "auto":
		// Find optimal time using the auto-scheduling algorithm
		// First, we need to extract the agent ID from the action
		agentID, err := s.getAgentIDFromAction(actionID)
		if err != nil {
			return nil, fmt.Errorf("failed to get agent ID for action: %v", err)
		}

		optimalTime, err := s.findOptimalPostTime(agentID)
		if err != nil {
			return nil, fmt.Errorf("failed to find optimal post time: %v", err)
		}

		// Update database to scheduled status with the calculated time
		err = s.updateActionStatus(actionID, "scheduled", optimalTime)
		if err != nil {
			return nil, fmt.Errorf("failed to update action status: %v", err)
		}

		// Schedule the action for the optimal time
		err = s.scheduleAction(actionID, optimalTime)
		if err != nil {
			return nil, err
		}

		return &optimalTime, nil

	case "schedule":
		fmt.Println("scheduledTime", scheduledTime)
		if scheduledTime == nil {
			return nil, errors.New("scheduled time is required for schedule type")
		}

		// Update database to scheduled status
		err := s.updateActionStatus(actionID, "scheduled", *scheduledTime)
		if err != nil {
			return nil, fmt.Errorf("failed to update action status: %v", err)
		}

		// Schedule the action
		err = s.scheduleAction(actionID, *scheduledTime)
		if err != nil {
			return nil, err
		}

		return scheduledTime, nil

	default:
		return nil, errors.New("invalid time type")
	}
}

func (s *ElizaService) scheduleAction(actionID string, scheduledTime time.Time) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	// Check if action is already scheduled
	if _, exists := s.scheduledActions[actionID]; exists {
		return errors.New("action is already scheduled")
	}

	duration := time.Until(scheduledTime)
	if duration <= 0 {
		// If time is in the past or now, execute immediately
		return s.ApproveAction(actionID)
	}

	cancelChan := make(chan bool, 1)
	timer := time.AfterFunc(duration, func() {
		select {
		case <-cancelChan:
			// Action was cancelled
			return
		default:
			// Execute the action
			err := s.ApproveAction(actionID)
			if err != nil {
				fmt.Printf("Failed to approve scheduled action %s: %v\n", actionID, err)
			}

			// Remove from scheduled actions
			s.mutex.Lock()
			delete(s.scheduledActions, actionID)
			s.mutex.Unlock()
		}
	})

	s.scheduledActions[actionID] = &ScheduledAction{
		ActionID: actionID,
		Timer:    timer,
		Cancel:   cancelChan,
	}

	return nil
}

func (s *ElizaService) RejectAction(actionID string, rejectionReason string) error {
	url := fmt.Sprintf("%s/actions/reject/%s", s.elizaApiUrl, actionID)

	body := map[string]interface{}{
		"rejectionReason": rejectionReason,
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return err
	}

	var elizaRejectActionResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaRejectActionResponse)
	if err != nil {
		return err
	}

	if !elizaRejectActionResponse.Success {
		return errors.New(elizaRejectActionResponse.Message)
	}

	return nil
}

func (s *ElizaService) FlagAction(actionID string, userID string, reason string) error {
	url := fmt.Sprintf("%s/actions/flag/%s", s.elizaApiUrl, actionID)

	body := map[string]interface{}{
		"userId": userID,
	}

	if strings.TrimSpace(reason) != "" {
		body["reason"] = reason
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("failed to marshal flag payload: %w", err)
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("failed to create flag request: %w", err)
	}

	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("failed to execute flag request: %w", err)
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return fmt.Errorf("failed to read flag response: %w", err)
	}

	if response.StatusCode >= 400 {
		return fmt.Errorf("flag request failed: status=%d body=%s", response.StatusCode, string(responseBody))
	}

	var flagResponse models.ElizaV2BasicResponse
	if err := json.Unmarshal(responseBody, &flagResponse); err != nil {
		return fmt.Errorf("failed to parse flag response: %w", err)
	}

	if !flagResponse.Success {
		return errors.New(flagResponse.Message)
	}

	return nil
}

func (s *ElizaService) ResolveFlaggedAction(actionID string, resolvedBy string, resolution string, resolutionReason string) error {
	url := fmt.Sprintf("%s/actions/flag/%s/resolve", s.elizaApiUrl, actionID)

	body := map[string]interface{}{
		"resolvedBy": resolvedBy,
		"resolution": resolution,
	}

	if strings.TrimSpace(resolutionReason) != "" {
		body["resolutionReason"] = resolutionReason
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("failed to marshal resolve flag payload: %w", err)
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("failed to create resolve flag request: %w", err)
	}

	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("failed to execute resolve flag request: %w", err)
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return fmt.Errorf("failed to read resolve flag response: %w", err)
	}

	if response.StatusCode >= 400 {
		return fmt.Errorf("resolve flag request failed: status=%d body=%s", response.StatusCode, string(responseBody))
	}

	var resolveResponse models.ElizaV2BasicResponse
	if err := json.Unmarshal(responseBody, &resolveResponse); err != nil {
		return fmt.Errorf("failed to parse resolve flag response: %w", err)
	}

	if !resolveResponse.Success {
		return errors.New(resolveResponse.Message)
	}

	return nil
}

func (s *ElizaService) RegenerateActionContent(actionID string, lengthOverride *models.LengthOverride) (map[string]interface{}, error) {
	url := fmt.Sprintf("%s/actions/regenerate/%s", s.elizaApiUrl, actionID)

	body := map[string]interface{}{}
	if lengthOverride != nil {
		body["lengthOverride"] = map[string]int{
			"min": lengthOverride.Min,
			"max": lengthOverride.Max,
		}
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	// Use a longer timeout for regeneration (30 seconds)
	client := &http.Client{
		Timeout: 30 * time.Second,
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	var result map[string]interface{}
	err = json.Unmarshal(responseBody, &result)
	if err != nil {
		return nil, err
	}

	// Check if the response has success field
	if success, ok := result["success"].(bool); ok && !success {
		errorMsg := "Unknown error"
		if msg, ok := result["message"].(string); ok {
			errorMsg = msg
		}
		return nil, errors.New(errorMsg)
	}

	return result, nil
}

func (s *ElizaService) CancelScheduledAction(actionID string) error {
	// First, get the current action state from database (source of truth)
	actionInfo, err := s.getActionInfo(actionID)
	if err != nil {
		return fmt.Errorf("action not found: %v", err)
	}

	// Validate that the action can be cancelled
	if actionInfo.Status != "scheduled" {
		return fmt.Errorf("action is not scheduled (current status: %s)", actionInfo.Status)
	}

	// Check if the scheduled time has already passed
	if actionInfo.PostAt.Before(time.Now()) {
		return fmt.Errorf("action was scheduled for the past and may have already executed")
	}

	// Cancel in-memory timer if it exists (graceful cleanup)
	s.mutex.Lock()
	if scheduledAction, exists := s.scheduledActions[actionID]; exists {
		scheduledAction.Timer.Stop()

		// Signal cancellation to prevent execution
		select {
		case scheduledAction.Cancel <- true:
		default:
		}

		// Remove from memory
		delete(s.scheduledActions, actionID)
	}
	s.mutex.Unlock()

	// Update database to pending status (revert to schedulable state)
	err = s.updateActionStatus(actionID, "pending", time.Time{})
	if err != nil {
		return fmt.Errorf("failed to update action status in database: %v", err)
	}

	return nil
}

// Helper method to get action info from database
func (s *ElizaService) getActionInfo(actionID string) (*ActionInfo, error) {
	url := fmt.Sprintf("%s/actions/info/%s", s.expressApiUrl, actionID)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	if response.StatusCode == 404 {
		return nil, fmt.Errorf("action not found")
	}

	if response.StatusCode != 200 {
		responseBody, _ := io.ReadAll(response.Body)
		return nil, fmt.Errorf("failed to get action info: %s", string(responseBody))
	}

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	var actionInfo ActionInfo
	err = json.Unmarshal(responseBody, &actionInfo)
	if err != nil {
		return nil, err
	}

	return &actionInfo, nil
}

// ActionInfo represents the database action structure
type ActionInfo struct {
	ID     string    `json:"id"`
	Status string    `json:"status"`
	PostAt time.Time `json:"postAt"`
}

func (s *ElizaService) updateActionStatus(actionID string, status string, postAt time.Time) error {
	url := fmt.Sprintf("%s/actions/status/%s", s.expressApiUrl, actionID)

	body := map[string]interface{}{
		"status": status,
	}

	if !postAt.IsZero() {
		body["postAt"] = postAt.Format(time.RFC3339)
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return err
	}

	request, err := http.NewRequest("PUT", url, bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()

	if response.StatusCode != 200 {
		responseBody, _ := io.ReadAll(response.Body)
		return fmt.Errorf("failed to update action status: %s", string(responseBody))
	}

	return nil
}

// ScheduledAction represents an action with its scheduled time
type ScheduledActionResponse struct {
	ID     string    `json:"id"`
	PostAt time.Time `json:"postAt"`
}

func (s *ElizaService) getScheduledActions(agentID string) ([]ScheduledActionResponse, error) {
	url := fmt.Sprintf("%s/actions/scheduled/%s", s.expressApiUrl, agentID)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	if response.StatusCode != 200 {
		responseBody, _ := io.ReadAll(response.Body)
		return nil, fmt.Errorf("failed to get scheduled actions: %s", string(responseBody))
	}

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	var scheduledActions []ScheduledActionResponse
	err = json.Unmarshal(responseBody, &scheduledActions)
	if err != nil {
		return nil, err
	}

	return scheduledActions, nil
}

// getUserTimezone fetches the user's timezone from the database via agentID
func (s *ElizaService) getUserTimezone(agentID string) (string, error) {
	url := fmt.Sprintf("%s/actions/timezone/%s", s.expressApiUrl, agentID)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return "", err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()

	if response.StatusCode != 200 {
		// Default to America/New_York if can't fetch timezone
		return "America/New_York", nil
	}

	var result struct {
		Timezone string `json:"timezone"`
	}

	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		return "", err
	}

	return result.Timezone, nil
}

// isInSleepHours checks if the given time falls in the blocked hours (10pm - 6am) in the user's timezone
func (s *ElizaService) isInSleepHours(t time.Time, timezone string) bool {
	location, err := time.LoadLocation(timezone)
	if err != nil {
		location = time.UTC
	}

	// Convert to user's local time
	localTime := t.In(location)
	hour := localTime.Hour()

	// Block hours: 22 (10pm) through 5 (5:59am) - 6am is allowed
	return hour >= 22 || hour < 6
}

// hasConflictWithScheduled checks if a candidate time conflicts with any scheduled action (within 1 hour)
func (s *ElizaService) hasConflictWithScheduled(candidateTime time.Time, scheduledTimes []time.Time) bool {
	oneHour := time.Hour
	for _, scheduledTime := range scheduledTimes {
		timeDiff := candidateTime.Sub(scheduledTime)
		if timeDiff < 0 {
			timeDiff = -timeDiff
		}
		if timeDiff < oneHour {
			return true
		}
	}
	return false
}

func (s *ElizaService) findOptimalPostTime(agentID string) (time.Time, error) {
	// Get user's timezone
	timezone, err := s.getUserTimezone(agentID)
	if err != nil {
		fmt.Printf("[AI-SCHEDULE] Failed to get timezone: %v\n", err)
		return time.Time{}, err
	}

	location, err := time.LoadLocation(timezone)
	if err != nil {
		location = time.UTC
	}

	scheduledActions, err := s.getScheduledActions(agentID)
	if err != nil {
		fmt.Printf("[AI-SCHEDULE] Failed to get scheduled actions: %v\n", err)
		return time.Time{}, err
	}

	now := time.Now()
	oneHour := time.Hour

	// Convert scheduled times to a sorted slice
	scheduledTimes := make([]time.Time, len(scheduledActions))
	for i, action := range scheduledActions {
		scheduledTimes[i] = action.PostAt
	}

	// Start checking from 1 hour from now (minimum)
	candidateTime := now.Add(oneHour)

	// Find a valid time slot
	maxIterations := 200 // Increased to handle more complex scenarios
	iteration := 0

	for iteration < maxIterations {

		// Check if in sleep hours (10pm - 6am)
		if s.isInSleepHours(candidateTime, timezone) {
			// Advance to 6am the next day
			localTime := candidateTime.In(location)
			nextMorning := time.Date(localTime.Year(), localTime.Month(), localTime.Day(), 6, 0, 0, 0, location)

			// If we're already past 6am today, go to tomorrow
			if localTime.Hour() >= 6 {
				nextMorning = nextMorning.Add(24 * time.Hour)
			}

			candidateTime = nextMorning
			continue
		}

		// Check if at least 1 hour from now
		if candidateTime.Sub(now) < oneHour {
			candidateTime = now.Add(oneHour)
			continue
		}

		// Check for conflicts with scheduled actions
		if s.hasConflictWithScheduled(candidateTime, scheduledTimes) {
			// Find the next scheduled action after this time and move past it
			closestFutureTime := candidateTime
			for _, scheduledTime := range scheduledTimes {
				if scheduledTime.After(candidateTime) && scheduledTime.Before(closestFutureTime.Add(2*oneHour)) {
					closestFutureTime = scheduledTime
				}
			}
			candidateTime = closestFutureTime.Add(oneHour)
			iteration++
			continue
		}

		// At this point, candidateTime is valid - now apply smart randomness
		// Calculate safe randomness window based on constraints
		maxNegativeMinutes := 60 // Start with ±1 hour
		maxPositiveMinutes := 60

		// Check sleep hours boundary going backwards
		localCandidate := candidateTime.In(location)
		candidateHour := localCandidate.Hour()

		// If we're at 6am-7am, limit negative offset to avoid going into sleep hours (before 6am)
		if candidateHour == 6 {
			maxNegativeMinutes = localCandidate.Minute() // Can only go back to 6:00am
		}

		// Check 1-hour spacing going backwards
		for _, scheduledTime := range scheduledTimes {
			if scheduledTime.Before(candidateTime) {
				gapMinutes := int(candidateTime.Sub(scheduledTime).Minutes())
				if gapMinutes < 60+maxNegativeMinutes {
					safeNegative := gapMinutes - 60
					if safeNegative < maxNegativeMinutes {
						maxNegativeMinutes = safeNegative
					}
				}
			}
		}

		// Check sleep hours boundary going forwards (21:59 -> can't go past 22:00)
		if candidateHour == 21 {
			minutesUntilSleep := 60 - localCandidate.Minute() // Minutes until 22:00
			if minutesUntilSleep < maxPositiveMinutes {
				maxPositiveMinutes = minutesUntilSleep - 1 // Leave 1 minute buffer
			}
		}

		// Check 1-hour spacing going forwards
		for _, scheduledTime := range scheduledTimes {
			if scheduledTime.After(candidateTime) {
				gapMinutes := int(scheduledTime.Sub(candidateTime).Minutes())
				if gapMinutes < 60+maxPositiveMinutes {
					safePositive := gapMinutes - 60
					if safePositive < maxPositiveMinutes {
						maxPositiveMinutes = safePositive
					}
				}
			}
		}

		// Ensure we have at least some randomness possible
		if maxNegativeMinutes < 0 {
			maxNegativeMinutes = 0
		}
		if maxPositiveMinutes < 0 {
			maxPositiveMinutes = 0
		}

		// Apply randomness within safe window
		var randomMinutes int
		var finalTime time.Time

		if maxNegativeMinutes > 0 || maxPositiveMinutes > 0 {
			// Generate random offset within safe range
			totalRange := maxNegativeMinutes + maxPositiveMinutes
			randomOffset := rand.Intn(totalRange + 1)
			randomMinutes = randomOffset - maxNegativeMinutes
			finalTime = candidateTime.Add(time.Duration(randomMinutes) * time.Minute)

			fmt.Printf("[AI-SCHEDULE] Scheduled for %s (%s)\n",
				finalTime.In(location).Format("15:04 MST"), timezone)
			return finalTime, nil
		} else {
			// No safe randomness possible, use base time
			fmt.Printf("[AI-SCHEDULE] Scheduled for %s (%s)\n",
				candidateTime.In(location).Format("15:04 MST"), timezone)
			return candidateTime, nil
		}
	}

	// Safety fallback: schedule 2 hours from now if we couldn't find a slot
	fallbackTime := now.Add(2 * oneHour)
	fmt.Printf("[AI-SCHEDULE] FALLBACK: Hit iteration limit, scheduled for %s (%s)\n",
		fallbackTime.In(location).Format("15:04 MST"), timezone)
	return fallbackTime, nil
}

func (s *ElizaService) getAgentIDFromAction(actionID string) (string, error) {
	url := fmt.Sprintf("%s/actions/info/%s", s.expressApiUrl, actionID)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return "", err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()

	if response.StatusCode != 200 {
		responseBody, _ := io.ReadAll(response.Body)
		return "", fmt.Errorf("failed to get action info: %s", string(responseBody))
	}

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return "", err
	}

	var actionInfo struct {
		AgentID string `json:"agentId"`
	}
	err = json.Unmarshal(responseBody, &actionInfo)
	if err != nil {
		return "", err
	}

	return actionInfo.AgentID, nil
}

func (s *ElizaService) HandleLinkedInWebhook(body []byte, path string, jobId string) error {

	// forward also with last segment of path
	segments := strings.Split(path, "/")
	if len(segments) < 3 {
		return errors.New("invalid path")
	}
	secondToLastIndex := len(segments) - 2
	if secondToLastIndex < 0 {
		return errors.New("invalid path")
	}
	secondToLastSegment := segments[secondToLastIndex]
	if secondToLastSegment != "profile" && secondToLastSegment != "timeline" {
		return errors.New("invalid path")
	}

	url := fmt.Sprintf("%s/linkedin/webhook/%s/%s", s.elizaApiUrl, secondToLastSegment, jobId)
	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()

	if response.StatusCode != 200 {
		responseBody, _ := io.ReadAll(response.Body)
		return fmt.Errorf("failed to forward to sigma engine: %s", string(responseBody))
	}

	return nil
}

func (s *ElizaService) StartLinkedInScraping(linkedinUrl string, agentId string) ([]byte, error) {
	fmt.Printf("[AGENT-API] Starting LinkedIn scraping - linkedinUrl: %s, agentId: %s\n", linkedinUrl, agentId)

	// Create request body
	requestBody := map[string]interface{}{
		"linkedinUrl": linkedinUrl,
		"agentId":     agentId,
	}

	body, err := json.Marshal(requestBody)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request body: %v", err)
	}

	// Make request to sigma engine
	url := fmt.Sprintf("%s/scrape/linkedin/start", s.elizaApiUrl)
	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %v", err)
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, fmt.Errorf("failed to send request to sigma engine: %v", err)
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response body: %v", err)
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) StartDirectChat(agentID string, userID string, body []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/direct/start/%s", s.elizaApiUrl, agentID)

	// Log comprehensive request details
	fmt.Printf("[ElizaService] StartDirectChat called:\n")
	fmt.Printf("  - agentID: %s\n", agentID)
	fmt.Printf("  - userID: %s\n", userID)
	fmt.Printf("  - url: %s\n", url)
	fmt.Printf("  - body length: %d bytes\n", len(body))
	fmt.Printf("  - body content: %s\n", string(body))

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		fmt.Printf("[ElizaService] Failed to create HTTP request: %v\n", err)
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	fmt.Printf("[ElizaService] Request headers set:\n")
	fmt.Printf("  - Content-Type: application/json\n")
	fmt.Printf("  - X-USER-ID: %s\n", userID)
	fmt.Printf("  - X-Sigma-Secret: [REDACTED]\n")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		fmt.Printf("[ElizaService] HTTP request failed: %v\n", err)
		return nil, err
	}
	defer response.Body.Close()

	fmt.Printf("[ElizaService] Response status: %d\n", response.StatusCode)

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		fmt.Printf("[ElizaService] Failed to read response body: %v\n", err)
		return nil, err
	}

	fmt.Printf("[ElizaService] Response body: %s\n", string(responseBody))

	if response.StatusCode != 200 {
		fmt.Printf("[ElizaService] Non-200 status code received: %d\n", response.StatusCode)
		return nil, fmt.Errorf("failed to start direct chat: %s", string(responseBody))
	}

	fmt.Printf("[ElizaService] StartDirectChat completed successfully\n")
	return responseBody, nil
}

func (s *ElizaService) StopDirectChat(agentID string, force bool) ([]byte, error) {
	url := fmt.Sprintf("%s/direct/stop/%s", s.elizaApiUrl, agentID)
	if force {
		url += "?force=true"
	}
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) GenerateOnboardingPosts(body []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/onboarding/generate-posts", s.elizaApiUrl)
	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) GetDirectChatStatus(agentID string) ([]byte, error) {
	url := fmt.Sprintf("%s/direct/status/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) GenerateOnboardingReplies(body []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/onboarding/generate-replies", s.elizaApiUrl)
	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) ProcessOnboardingFeedback(body []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/creation/post-feedback", s.elizaApiUrl)
	request, err := http.NewRequest("POST", url, bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// ValidateAgentOwnership validates that the specified user owns the specified agent
func (s *ElizaService) ValidateAgentOwnership(userID, agentID string) (bool, error) {
	// Make API call to Express API to validate agent ownership
	url := fmt.Sprintf("%s/character/validate-ownership", s.expressApiUrl)

	requestBody := map[string]string{
		"userId":  userID,
		"agentId": agentID,
	}

	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return false, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		return false, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return false, err
	}
	defer response.Body.Close()

	if response.StatusCode == 200 {
		return true, nil
	} else if response.StatusCode == 403 {
		return false, nil // User doesn't own the agent
	} else {
		responseBody, _ := io.ReadAll(response.Body)
		return false, fmt.Errorf("validation failed with status %d: %s", response.StatusCode, string(responseBody))
	}
}

func (s *ElizaService) CreatePost(
	agentID string,
	context string,
	imageIds []string,
	videoIds []string,
	generateVariations bool,
	actionId string,
	subreddit string,
	generateAIImages bool,
	aiImageCount int,
	aiImageModel string,
	customImagePrompt string,
	knowledgeGroundingEnabled *bool,
	knowledgeGroundingMode string,
	ephemeralContext string,
	urlContext string,
) ([]byte, error) {
	url := fmt.Sprintf("%s/create-post", s.elizaApiUrl)

	requestBody := map[string]interface{}{
		"agentId":            agentID,
		"context":            context,
		"imageIds":           imageIds,
		"videoIds":           videoIds,
		"generateVariations": generateVariations,
		"actionId":           actionId,
		"subreddit":          subreddit,
		"generateAIImages":   generateAIImages,
		"aiImageCount":       aiImageCount,
		"aiImageModel":       aiImageModel,
		"customImagePrompt":  customImagePrompt,
	}
	
	// Log video IDs if present
	if len(videoIds) > 0 {
		fmt.Printf("[ElizaService] Forwarding %d video ID(s) to Sigma: %v\n", len(videoIds), videoIds)
	}

	if knowledgeGroundingEnabled != nil {
		requestBody["knowledgeGroundingEnabled"] = *knowledgeGroundingEnabled
	}
	if knowledgeGroundingMode != "" {
		requestBody["knowledgeGroundingMode"] = knowledgeGroundingMode
	}
	if ephemeralContext != "" {
		fmt.Printf("[ElizaService] Forwarding ephemeral context to Sigma: %s\n", ephemeralContext)
		requestBody["ephemeralContext"] = ephemeralContext
	}
	if urlContext != "" {
		fmt.Printf("[ElizaService] Forwarding URL context to Sigma (length: %d)\n", len(urlContext))
		requestBody["urlContext"] = urlContext
	}

	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// ExtractLeads extracts leads from agent actions via Sigma Engine
func (s *ElizaService) ExtractLeads(agentID string, userID string) ([]byte, error) {
	url := fmt.Sprintf("%s/leads/extract/%s", s.elizaApiUrl, agentID)

	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) GenerateReplyVariations(agentID string, actionID string, existingContent string) ([]byte, error) {
	url := fmt.Sprintf("%s/generate-reply-variations", s.elizaApiUrl)

	requestBody := map[string]interface{}{
		"agentId":         agentID,
		"actionId":        actionID,
		"existingContent": existingContent,
	}

	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GenerateQuoteVariations generates quote variations for a post
func (s *ElizaService) GenerateQuoteVariations(agentID string, actionID string, existingContent string) ([]byte, error) {
	url := fmt.Sprintf("%s/generate-quote-variations", s.elizaApiUrl)

	requestBody := map[string]interface{}{
		"agentId":         agentID,
		"actionId":        actionID,
		"existingContent": existingContent,
	}

	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// EnrichLead enriches a lead via Sigma Engine
func (s *ElizaService) EnrichLead(requestBody []byte, userID string) ([]byte, error) {
	url := fmt.Sprintf("%s/leads/enrich", s.elizaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	// Use a client with a 10 minute timeout to handle long-running enrichment processes
	client := &http.Client{
		Timeout: 10 * time.Minute,
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GetLeadStatus gets lead enrichment status via Sigma Engine
func (s *ElizaService) GetLeadStatus(leadID string, userID string) ([]byte, error) {
	url := fmt.Sprintf("%s/leads/status/%s", s.elizaApiUrl, leadID)

	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	// Use a client with a 10 second timeout for status checks (should be quick)
	client := &http.Client{
		Timeout: 10 * time.Second,
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GetLeadSalesProfile gets sales intelligence profile for a lead via Sigma Engine
func (s *ElizaService) GetLeadSalesProfile(leadID string, userID string) ([]byte, error) {
	url := fmt.Sprintf("%s/leads/%s/sales-profile", s.elizaApiUrl, leadID)

	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// SearchLeadMemories searches lead memories for sales intelligence via Sigma Engine
func (s *ElizaService) SearchLeadMemories(leadID string, requestBody []byte, userID string) ([]byte, error) {
	url := fmt.Sprintf("%s/leads/%s/search-memories", s.elizaApiUrl, leadID)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)
	request.Header.Set("X-USER-ID", userID)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GenerateRedditPostTitle generates a personable Reddit title from an article URL
func (s *ElizaService) GenerateRedditPostTitle(requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/reddit/generate-post-title", s.elizaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{
		Timeout: 15 * time.Second, // Allow time for article fetch and LLM call
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GenerateSubredditSuggestions generates personalized subreddit suggestions
func (s *ElizaService) GenerateSubredditSuggestions(requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/reddit/generate-subreddit-suggestions", s.elizaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{
		Timeout: 30 * time.Second, // Allow time for LLM call
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

func (s *ElizaService) RewriteText(selectedText string, fullText string, context string, customPrompt string) ([]byte, error) {
	url := fmt.Sprintf("%s/rewrite-text", s.elizaApiUrl)

	requestBody := map[string]interface{}{
		"selectedText": selectedText,
		"fullText":     fullText,
		"context":      context,
		"customPrompt": customPrompt,
	}

	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.elizaSecret)

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, err
	}

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}
