package agents

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"

	"github.com/google/uuid"
)

const runnerBaseURL = "http://eliza:3000"

func startAgentInRunner(id uuid.UUID, config string) error {
	url := fmt.Sprintf("%s/agents/%s", runnerBaseURL, id.String())
	response, err := http.Post(url, "application/json", strings.NewReader(config))
	if err != nil {
		return fmt.Errorf("failed to start agent in runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		fmt.Printf("Request to %s returned non-200 status: %d\n", url, response.StatusCode)
		return fmt.Errorf("request to %s returned non-200 status: %d", url, response.StatusCode)
	}

	return nil
}

func getAgentStatusFromRunner(id []string) (map[string]bool, error) {
	for _, agentID := range id {
		if _, err := uuid.Parse(agentID); err != nil {
			return nil, fmt.Errorf("invalid UUID format for agent ID %s: %v", agentID, err)
		}
	}

	url := fmt.Sprintf("%s/agent-status", runnerBaseURL)
	if len(id) > 0 {
		url = fmt.Sprintf("%s?agentIds=%s", url, strings.Join(id, ","))
	}
	response, err := http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent status from runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		var errorBody map[string]interface{}
		if err := json.NewDecoder(response.Body).Decode(&errorBody); err != nil {
			log.Printf("Failed to decode error response: %v", err)
		} else {
			log.Printf("Error response from runner: %+v", errorBody)
		}
		return nil, fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	var result map[string]bool
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %v", err)
	}

	return result, nil
}

func stopAgentInRunner(id uuid.UUID) error {
	url := fmt.Sprintf("%s/agents/%s/stop", runnerBaseURL, id.String())
	req, err := http.NewRequest(http.MethodPost, url, nil)
	if err != nil {
		return fmt.Errorf("failed to create request: %v", err)
	}

	response, err := http.DefaultClient.Do(req)
	if err != nil {
		return fmt.Errorf("failed to stop agent in runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK && response.StatusCode != http.StatusNoContent {
		return fmt.Errorf("runner returned non-200/204 status: %d", response.StatusCode)
	}

	return nil
}
