package agents

import (
	"fmt"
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
		return fmt.Errorf("runner returned non-200 status: %d", response.StatusCode)
	}

	return nil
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
