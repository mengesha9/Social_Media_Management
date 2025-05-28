package service

import (
	"agentapi/api/client"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type CharacterService struct {
	apiClient *client.Client
}

func NewCharacterService(apiClient *client.Client) *CharacterService {
	return &CharacterService{
		apiClient: apiClient,
	}
}

func (s *CharacterService) CreateCharacter(username string) (io.ReadCloser, error) {
	// later we will add rpc with the express-api, but for now we will just
	// directly call the url http://host.docker.internal/character/create
	// with the body { username: string, email: "t", password: "t", userId: "t" }

	body, err := json.Marshal(map[string]string{
		"username": username,
		"email":    "t",
		"password": "t",
		"userId":   "t",
	})

	if err != nil {
		return nil, err
	}

	fmt.Println("sending request to express-api")

	resp, err := http.Post("http://express-api:8081/character/create", "application/json", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	fmt.Println("response from express-api")

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to create character: %s", resp.Status)
	}

	return resp.Body, nil
}
