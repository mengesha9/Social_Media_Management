package service

import (
	"agentapi/models"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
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

func (s *ElizaService) CreateAgent(character *models.ElizaV2Character) ([]byte, error) {

	body := map[string]interface{}{
		"characterJson": character,
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", fmt.Sprintf("%s/api/agents", s.elizaApiUrl), bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")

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

	// responseBody is: {success: boolean, data: {id: string}}
	var elizaCreationResponse models.ElizaV2CreationResponse
	err = json.Unmarshal(responseBody, &elizaCreationResponse)
	if err != nil {
		return nil, err
	}

	if !elizaCreationResponse.Success {
		return nil, errors.New(elizaCreationResponse.Error.Details)
	}

	userResponse := map[string]string{
		"id": elizaCreationResponse.Data.ID,
	}
	return json.Marshal(userResponse)
}

func (s *ElizaService) DeleteAgent(agentID string) error {
	url := fmt.Sprintf("%s/api/agents/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("DELETE", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		return err
	}

	defer response.Body.Close()

	if response.StatusCode != 204 {
		return errors.New("failed to delete agent")
	}

	return nil
}

func (s *ElizaService) StartAgent(agentID string) error {
	url := fmt.Sprintf("%s/api/agents/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")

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
		return errors.New(elizaDeletionResponse.Error.Code)
	}

	return nil
}

func (s *ElizaService) StopAgent(agentID string) error {
	url := fmt.Sprintf("%s/api/agents/%s", s.elizaApiUrl, agentID)
	request, err := http.NewRequest("PUT", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")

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

	if elizaDeletionResponse.Success == false {
		if elizaDeletionResponse.Error.Message == "Agent not found" {
			fmt.Println("Agent not found")
			return nil
		}
		return errors.New(elizaDeletionResponse.Error.Message)
	}

	return nil
}

func (s *ElizaService) ApproveAction(actionID string) error {
	url := fmt.Sprintf("%s/api/agents/approve-action/%s", s.elizaApiUrl, actionID)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")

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
		return errors.New(elizaApproveActionResponse.Error.Message)
	}

	return nil
}

func (s *ElizaService) ApproveActionWithScheduling(actionID string, timeType string, scheduledTime *time.Time) error {
	switch timeType {
	case "instant":
		// Update database to approved status and execute immediately
		err := s.updateActionStatus(actionID, "approved", time.Now())
		if err != nil {
			return fmt.Errorf("failed to update action status: %v", err)
		}
		return s.ApproveAction(actionID)

	case "auto":
		// Update database to scheduled status and let eliza handle timing
		err := s.updateActionStatus(actionID, "scheduled", time.Time{})
		if err != nil {
			return fmt.Errorf("failed to update action status: %v", err)
		}
		return s.ApproveAction(actionID)

	case "schedule":
		fmt.Println("scheduledTime", scheduledTime)
		if scheduledTime == nil {
			return errors.New("scheduled time is required for schedule type")
		}

		// Update database to scheduled status
		err := s.updateActionStatus(actionID, "scheduled", *scheduledTime)
		if err != nil {
			return fmt.Errorf("failed to update action status: %v", err)
		}

		// Schedule the action
		return s.scheduleAction(actionID, *scheduledTime)

	default:
		return errors.New("invalid time type")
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

func (s *ElizaService) CancelScheduledAction(actionID string) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	scheduledAction, exists := s.scheduledActions[actionID]
	if !exists {
		return errors.New("no scheduled action found for this ID")
	}

	// Cancel the timer
	scheduledAction.Timer.Stop()

	// Signal cancellation
	select {
	case scheduledAction.Cancel <- true:
	default:
	}

	// Remove from scheduled actions
	delete(s.scheduledActions, actionID)

	// Update database to pending status
	err := s.updateActionStatus(actionID, "pending", time.Time{})
	if err != nil {
		return fmt.Errorf("failed to update action status: %v", err)
	}

	return nil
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
