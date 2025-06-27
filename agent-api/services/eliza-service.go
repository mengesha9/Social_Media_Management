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
)

type ElizaService struct {
	elizaSecret string
	elizaApiUrl string
}

func NewElizaService(elizaSecret string, elizaApiUrl string) *ElizaService {
	return &ElizaService{
		elizaSecret: elizaSecret,
		elizaApiUrl: elizaApiUrl,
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
