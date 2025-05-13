package actions

import (
	"agentapi/api/client"
	"agentapi/models"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"os"
	"sync"
	"time"
)

type ActionsService struct {
	scheduledActions map[string]chan struct{} // Map to track scheduled actions and their cancellation channels
	mu               sync.RWMutex             // Mutex to protect the map
	client           *client.Client
}

func NewActionsService(client *client.Client) *ActionsService {
	return &ActionsService{
		scheduledActions: make(map[string]chan struct{}),
		client:           client,
	}
}

func (s *ActionsService) RegisterAction(ctx context.Context, action models.Action) error {
	expressAPIURL := "http://express-api:8081/actions/register"

	jsonData, err := json.Marshal(action)
	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", expressAPIURL, bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to register action: %d", resp.StatusCode)
	}

	return nil
}

func (s *ActionsService) ApproveAction(ctx context.Context, id string, postTime time.Time) error {
	// first we get the action from express api
	// then send the action to eliza
	// then update the action in express api
	expressAPIURLGet := "http://express-api:8081/actions/get/" + id
	expressAPIURLUpdate := "http://express-api:8081/actions/approved/" + id

	req, err := http.NewRequest("GET", expressAPIURLGet, nil)
	if err != nil {
		return err
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to get action from express api: %d", resp.StatusCode)
	}

	var action models.PendingAction
	err = json.NewDecoder(resp.Body).Decode(&action)
	if err != nil {
		return err
	}
	// update the posttime with what is passed in

	action.PostAt = postTime

	// If the post time is in the future, we need to schedule it
	if postTime.After(time.Now()) {
		// Update the action with the scheduled time
		action.Status = models.ActionStatusScheduled

		log.Printf("scheduling post for %v", postTime)

		jsonData, err := json.Marshal(action)
		if err != nil {
			return fmt.Errorf("error marshaling action: %v", err)
		}

		req, err = http.NewRequest("POST", expressAPIURLUpdate, bytes.NewBuffer(jsonData))
		if err != nil {
			return fmt.Errorf("error creating request: %v", err)
		}

		req.Header.Set("Content-Type", "application/json")

		resp, err = http.DefaultClient.Do(req)
		if err != nil {
			return fmt.Errorf("error updating action in express api: %v", err)
		}

		defer resp.Body.Close()

		if resp.StatusCode != http.StatusOK {
			return fmt.Errorf("failed to update action in express api: %d", resp.StatusCode)
		}

		// Create a cancellation channel for this action
		s.mu.Lock()
		s.scheduledActions[action.ID.String()] = make(chan struct{})
		cancelChan := s.scheduledActions[action.ID.String()]
		s.mu.Unlock()

		// Schedule the actual posting
		go func() {
			select {
			case <-time.After(time.Until(postTime)):
				// Check if the action was cancelled
				s.mu.RLock()
				_, exists := s.scheduledActions[action.ID.String()]
				s.mu.RUnlock()

				if exists {
					s.executeAction(ctx, action)
				}
			case <-cancelChan:
				log.Printf("Action %s was cancelled", action.ID.String())
				return
			}
		}()

		return nil
	} else {
		log.Printf("Posting immediately")
		action.Status = models.ActionStatusApproved
	}

	// For immediate posting, execute the action now
	return s.executeAction(ctx, action)
}

func (s *ActionsService) executeAction(ctx context.Context, action models.PendingAction) error {
	elizaPayload := struct {
		Type        string `json:"type"`
		PostContent string `json:"postContent"`
		PostID      string `json:"postId,omitempty"`
		AgentID     string `json:"agentId"`
	}{
		Type:        string(action.Type),
		PostContent: action.Data.PostContent,
		PostID:      action.Data.Tweet.ID,
		AgentID:     action.AgentID,
	}

	elizaData, err := json.Marshal(elizaPayload)
	if err != nil {
		return fmt.Errorf("error marshaling Eliza payload: %v", err)
	}

	req, err := http.NewRequest("POST", "http://eliza:3000/approve/action", bytes.NewBuffer(elizaData))
	if err != nil {
		return fmt.Errorf("error creating request: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+os.Getenv("ELIZA_SECRET"))

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return fmt.Errorf("error sending tweet to Eliza: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to approve action in eliza: %d", resp.StatusCode)
	}

	// Update the action status in express api
	expressAPIURLUpdate := "http://express-api:8081/actions/approved/" + action.ID.String()
	jsonData, err := json.Marshal(action)
	if err != nil {
		return fmt.Errorf("error marshaling action: %v", err)
	}

	req, err = http.NewRequest("POST", expressAPIURLUpdate, bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("error creating request: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err = http.DefaultClient.Do(req)
	if err != nil {
		return fmt.Errorf("error updating action in express api: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to update action in express api: %d", resp.StatusCode)
	}

	// add metric to current hour
	err = s.client.UpdateSingleAgentMetric(ctx, action.AgentID, string(action.Type))
	if err != nil {
		return fmt.Errorf("error updating single agent metric: %v", err)
	}

	return nil
}

func (s *ActionsService) GetNextAvailableTimeSlot(ctx context.Context, actionID string, userID string) (time.Time, error) {
	// First get the action to find the agent ID
	expressAPIURLGet := "http://express-api:8081/actions/get/" + actionID
	req, err := http.NewRequest("GET", expressAPIURLGet, nil)
	if err != nil {
		return time.Time{}, fmt.Errorf("error creating request: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return time.Time{}, fmt.Errorf("error getting action from express api: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return time.Time{}, fmt.Errorf("failed to get action from express api: %d", resp.StatusCode)
	}

	var action models.PendingAction
	err = json.NewDecoder(resp.Body).Decode(&action)
	if err != nil {
		return time.Time{}, fmt.Errorf("error decoding action from express api: %v", err)
	}

	// Get all scheduled posts for this agent
	expressAPIURLGetScheduled := "http://express-api:8081/actions/scheduled/" + action.AgentID
	req, err = http.NewRequest("GET", expressAPIURLGetScheduled, nil)
	if err != nil {
		return time.Time{}, fmt.Errorf("error getting scheduled actions from express api: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err = http.DefaultClient.Do(req)
	if err != nil {
		return time.Time{}, fmt.Errorf("error getting scheduled actions from express api: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return time.Time{}, fmt.Errorf("failed to get scheduled actions from express api: %d", resp.StatusCode)
	}

	var scheduledActions []models.PendingAction
	err = json.NewDecoder(resp.Body).Decode(&scheduledActions)
	if err != nil {
		return time.Time{}, fmt.Errorf("error decoding scheduled actions from express api: %v", err)
	}

	// get users timezone
	expressAPIURLGetUser := "http://express-api:8081/users/get/" + userID
	req, err = http.NewRequest("GET", expressAPIURLGetUser, nil)
	if err != nil {
		return time.Time{}, fmt.Errorf("error getting user from express api: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err = http.DefaultClient.Do(req)
	if err != nil {
		return time.Time{}, fmt.Errorf("error getting user from express api: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return time.Time{}, fmt.Errorf("failed to get user from express api: %d", resp.StatusCode)
	}

	var user models.SupabaseUser
	err = json.NewDecoder(resp.Body).Decode(&user)
	if err != nil {
		return time.Time{}, fmt.Errorf("error decoding user from express api: %v", err)
	}

	furthestScheduledAction := time.Now()

	if len(scheduledActions) > 0 {
		furthestScheduledAction = scheduledActions[0].PostAt
	}

	// Add random time between 30 and 120 minutes
	randomMinutes := 30 + rand.Intn(90) // 30-120 minutes
	nextTime := furthestScheduledAction.Add(time.Duration(randomMinutes) * time.Minute)

	// use the users timezone to get the current time local to the user
	location, err := time.LoadLocation(user.Timezone)
	if err != nil {
		return time.Time{}, fmt.Errorf("error loading location: %v", err)
	}
	nextTime = nextTime.In(location)

	// if the next time is between midnight and 5am, users local time, keep adding between 45 minutes and 75 minutes until it's not
	if nextTime.Hour() >= 0 && nextTime.Hour() <= 5 {
		for nextTime.Hour() >= 0 && nextTime.Hour() <= 5 {
			nextTime = nextTime.Add(time.Duration(45+rand.Intn(30)) * time.Minute)
		}
	}

	return nextTime, nil
}

func (s *ActionsService) CancelPendingAction(ctx context.Context, id string) error {
	log.Printf("ActionsService.CancelPendingAction: Starting cancellation process for action ID %s", id)
	
	// First get the action to check if it's scheduled
	expressAPIURLGet := "http://express-api:8081/actions/get/" + id
	log.Printf("ActionsService.CancelPendingAction: Fetching action details from %s", expressAPIURLGet)
	
	req, err := http.NewRequest("GET", expressAPIURLGet, nil)
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error creating request to fetch action: %v", err)
		return err
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error communicating with express API: %v", err)
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Printf("ActionsService.CancelPendingAction: Failed to get action from express API with status code: %d", resp.StatusCode)
		return fmt.Errorf("failed to get action from express api: %d", resp.StatusCode)
	}

	var action models.PendingAction
	err = json.NewDecoder(resp.Body).Decode(&action)
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error decoding action response: %v", err)
		return fmt.Errorf("error decoding action from express api: %v", err)
	}

	log.Printf("ActionsService.CancelPendingAction: Retrieved action with ID %s, status: %s, agent ID: %s", 
		action.ID.String(), action.Status, action.AgentID)

	// If the action is not scheduled (no postAt time), return an error
	if action.PostAt.IsZero() || action.Status != models.ActionStatusScheduled {
		log.Printf("ActionsService.CancelPendingAction: Cannot cancel action %s as it is not scheduled (status: %s, postAt: %v)", 
			id, action.Status, action.PostAt)
		return fmt.Errorf("action is not scheduled")
	}

	// Signal cancellation through the channel
	s.mu.Lock()
	if cancelChan, exists := s.scheduledActions[action.ID.String()]; exists {
		log.Printf("ActionsService.CancelPendingAction: Closing cancellation channel for action %s", action.ID.String())
		close(cancelChan)
		delete(s.scheduledActions, action.ID.String())
	} else {
		log.Printf("ActionsService.CancelPendingAction: No cancellation channel found for action %s", action.ID.String())
	}
	s.mu.Unlock()

	// Update the action in express api to remove the scheduled time
	expressAPIURLUpdate := "http://express-api:8081/actions/cancel/" + id
	log.Printf("ActionsService.CancelPendingAction: Updating action status at %s", expressAPIURLUpdate)
	
	updateData := map[string]interface{}{
		"postAt": nil,
		"status": "pending",
	}

	jsonData, err := json.Marshal(updateData)
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error marshaling update data: %v", err)
		return fmt.Errorf("error marshaling update data: %v", err)
	}

	req, err = http.NewRequest("POST", expressAPIURLUpdate, bytes.NewBuffer(jsonData))
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error creating update request: %v", err)
		return fmt.Errorf("error creating request: %v", err)
	}

	req.Header.Set("Content-Type", "application/json")

	resp, err = http.DefaultClient.Do(req)
	if err != nil {
		log.Printf("ActionsService.CancelPendingAction: Error sending update to express API: %v", err)
		return fmt.Errorf("error updating action in express api: %v", err)
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Printf("ActionsService.CancelPendingAction: Failed to update action in express API with status code: %d", resp.StatusCode)
		return fmt.Errorf("failed to update action in express api: %d", resp.StatusCode)
	}

	log.Printf("ActionsService.CancelPendingAction: Successfully canceled and updated action %s", id)
	return nil
}
