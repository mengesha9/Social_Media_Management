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
}

func NewElizaService(elizaSecret string) *ElizaService {
	return &ElizaService{
		elizaSecret: elizaSecret,
	}
}

func (s *ElizaService) GetAgentStatus(agentIDs []string) ([]byte, error) {
	url := fmt.Sprintf("%s?agentIds=%s", string(models.Status), strings.Join(agentIDs, ","))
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

func (s *ElizaService) CreateAgent(character *models.ElizaV2RawCharacterFile) ([]byte, error) {

	fullCharacterFile := models.ElizaV2Character{
		Name: "Test agent",
		Settings: models.ElizaV2Settings{
			Model:                  "gpt-4o-mini",
			UserID:                 "5f7cc284-7789-4cbc-92e6-538bf67f5157",
			OpenAIKey:              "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",
			TwitterUsername:        "dominic_clerici",
			TwitterPassword:        "Rougay06",
			TwitterEmail:           "dclerici77@gmail.com",
			InstrumentationEnabled: true,
			DryRun:                 true,
			PostIntervalMin:        1,
			PostIntervalMax:        2,
			PostBehavior:           "approval",
			LikeBehavior:           "approval",
			RepostBehavior:         "approval",
			ReplyBehavior:          "approval",
			QuoteBehavior:          "approval",
		},
		Plugins:         []string{"@elizaos/plugin-openai", "@elizaos/plugin-bootstrap", "@elizaos/plugin-sql", "@elizaos/plugin-twitter"},
		Bio:             character.Bio,
		Lore:            character.Lore,
		PostExamples:    character.PostExamples,
		Adjectives:      character.Adjectives,
		Knowledge:       character.Knowledge,
		Topics:          character.Topics,
		MessageExamples: character.MessageExamples,
		Style:           character.Style,
	}

	body := map[string]interface{}{
		"characterJson": fullCharacterFile,
	}

	jsonData, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequest("POST", string(models.CreateAgent), bytes.NewBuffer(jsonData))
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

	if elizaCreationResponse.Success == false {
		return nil, errors.New(elizaCreationResponse.Error.Details)
	}

	userResponse := map[string]string{
		"id": elizaCreationResponse.Data.ID,
	}
	return json.Marshal(userResponse)
}

func (s *ElizaService) DeleteAgent(agentID string) error {
	url := fmt.Sprintf("%s%s", string(models.DeleteAgent), agentID)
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
	url := fmt.Sprintf("%s%s", string(models.Start), agentID)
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
	url := fmt.Sprintf("%s%s", string(models.Stop), agentID)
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
