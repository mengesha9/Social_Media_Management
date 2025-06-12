package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
)

type CharacterService struct {
	elizaService *ElizaService
}

func NewCharacterService(elizaService *ElizaService) *CharacterService {
	return &CharacterService{
		elizaService: elizaService,
	}
}

func (s *CharacterService) CreateCharacter(username string, name string, websites []string, userId string) ([]byte, error) {
	// later we will add rpc with the express-api, but for now we will just
	// directly call the url http://host.docker.internal/character/create
	// with the body { username: string, name: string, websites: string[], userId: string }

	body, err := json.Marshal(map[string]interface{}{
		"username": username,
		"name":     name,
		"websites": websites,
		"userId":   userId,
	})

	if err != nil {
		return nil, err
	}

	fmt.Println("sending request to express-api")

	req, err := http.NewRequest("POST", "http://express-api:8081/character/create", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", os.Getenv("EXPRESS_SECRET"))
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to create character: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	return body, nil
}

func (s *CharacterService) GeneratePosts(userId string) ([]byte, error) {
	body, err := json.Marshal(map[string]interface{}{
		"userId": userId,
	})

	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", "http://express-api:8081/character/generate-posts", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", os.Getenv("EXPRESS_SECRET"))
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to generate posts: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	return body, nil
}

func (s *CharacterService) GenerateReplies(userId string) ([]byte, error) {
	body, err := json.Marshal(map[string]string{
		"userId": userId,
	})

	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", "http://express-api:8081/character/generate-replies", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", os.Getenv("EXPRESS_SECRET"))
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to generate replies: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	return body, nil
}
