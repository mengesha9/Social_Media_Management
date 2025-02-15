package agents

import (
	"agentapi/models"
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"net/http"
	"strings"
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
		return fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	return nil
}

func stopAgentInRunner(id uuid.UUID) error {
	url := fmt.Sprintf("%s/agents/%s", runnerBaseURL, id.String())
	req, err := http.NewRequest(http.MethodDelete, url, nil)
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

func getRunningAgentsFromRunner() (*[]models.Agent, error) {
	response, err := http.Get(fmt.Sprintf("%s/agents", runnerBaseURL))
	if err != nil {
		return nil, fmt.Errorf("failed to get agents from runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	var result struct {
		Agents []models.Agent `json:"agents"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %v", err)
	}

	return &result.Agents, nil
}

func getAgentChannelsFromRunner(id uuid.UUID) (*models.ChannelsResponse, error) {
	url := fmt.Sprintf("%s/agents/%s/channels", runnerBaseURL, id.String())
	response, err := http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent channels from runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	var result models.ChannelsResponse
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %v", err)
	}

	return &result, nil
}

func getAgentMemoriesFromRunner(agentID uuid.UUID, roomID uuid.UUID) (*map[string]interface{}, error) {
	url := fmt.Sprintf("%s/agents/%s/%s/memories", runnerBaseURL, agentID.String(), roomID.String())
	response, err := http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent memories from runner: %v", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	var result map[string]interface{}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %v", err)
	}

	return &result, nil
}
