package service

import (
	"agentapi/models"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type ElizaService struct {
	elizaSecret string
}

func NewElizaService(elizaSecret string) *ElizaService {
	return &ElizaService{
		elizaSecret: elizaSecret,
	}
}

func (s *ElizaService) CreateNewAgent(character *models.ElizaV2RawCharacterFile) ([]byte, error) {

	fullCharacterFile := models.ElizaV2Character{
		Name: "Test agent",
		Settings: models.ElizaV2Settings{
			Model:           "gpt-4o-mini",
			UserID:          "5f7cc284-7789-4cbc-92e6-538bf67f5157",
			TwitterUsername: "JacobCleme30055",
			TwitterPassword: "Rougay06!",
			TwitterEmail:    "jacobclement108@gmail.com",
			PostBehavior:    "approval",
			LikeBehavior:    "approval",
			RepostBehavior:  "approval",
			ReplyBehavior:   "approval",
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

	json, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	// now we send the file to eliza
	url := "http://eliza-v2:3000/api/agents"
	// this is a post request with a body of the character file

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(json))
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

func (s *ElizaService) StartAgent(agentID string) error {
	fmt.Println("starting agent", agentID)
	return nil
}
