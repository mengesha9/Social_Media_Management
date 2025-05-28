package service

import (
	"agentapi/api/client"
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
)

type CharacterService struct {
	apiClient    *client.Client
	elizaService *ElizaService
}

func NewCharacterService(apiClient *client.Client, elizaService *ElizaService) *CharacterService {
	return &CharacterService{
		apiClient:    apiClient,
		elizaService: elizaService,
	}
}

func (s *CharacterService) CreateCharacter(username string, name string, websites string, userId string) error {
	// later we will add rpc with the express-api, but for now we will just
	// directly call the url http://host.docker.internal/character/create
	// with the body { username: string, email: "t", password: "t", userId: "t" }

	body, err := json.Marshal(map[string]string{
		"username": username,
		"name":     name,
		"websites": websites,
		"userId":   userId,
	})

	if err != nil {
		return err
	}

	fmt.Println("sending request to express-api")

	resp, err := http.Post("http://express-api:8081/character/create", "application/json", bytes.NewBuffer(body))
	if err != nil {
		return err
	}

	fmt.Println("response from express-api")

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to create character: %s", resp.Status)
	}

	return nil
}
