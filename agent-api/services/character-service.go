package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type CharacterService struct {
	elizaService  *ElizaService
	expressApiUrl string
	expressSecret string
}

func NewCharacterService(elizaService *ElizaService, expressApiUrl string, expressSecret string) *CharacterService {
	return &CharacterService{
		elizaService:  elizaService,
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

func (s *CharacterService) CreateCharacter(userId string, formValues json.RawMessage) ([]byte, error) {
	// later we will add rpc with the express-api, but for now we will just
	// directly call the url http://host.docker.internal/character/create
	// with the body { username: string, name: string, websites: string[], userId: string }

	body, err := json.Marshal(map[string]interface{}{
		"userId":     userId,
		"formValues": formValues,
	})

	if err != nil {
		return nil, err
	}

	fmt.Println("sending request to express-api")

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/create", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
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

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-posts", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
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

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-replies", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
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

func (s *CharacterService) GenerateFeedback(userId string, formValues json.RawMessage) ([]byte, error) {
	body, err := json.Marshal(map[string]interface{}{
		"userId":     userId,
		"formValues": formValues,
	})

	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-feedback", bytes.NewBuffer(body))
	if err != nil {
		fmt.Println("[GenerateFeedback] Failed to create request: ", err)
		return nil, err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		fmt.Println("[GenerateFeedback] Failed to send request: ", err)
		return nil, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		fmt.Println("url: ", s.expressApiUrl+"/character/generate-feedback")
		fmt.Println("[GenerateFeedback] Failed to generate feedback: ", resp.Status)
		return nil, fmt.Errorf("failed to generate feedback: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		fmt.Println("[GenerateFeedback] Failed to read response body: ", err)
		return nil, err
	}

	return body, nil
}

func (s *CharacterService) GenerateMBTI(userId string, characterId string) ([]byte, error) {
	fmt.Printf("[GO_SERVICE] === Starting MBTI Generation Request ===\n")
	fmt.Printf("[GO_SERVICE] Input userId: %s\n", userId)
	fmt.Printf("[GO_SERVICE] Input characterId: %s\n", characterId)
	fmt.Printf("[GO_SERVICE] Express API URL: %s\n", s.expressApiUrl)

	body, err := json.Marshal(map[string]interface{}{
		"userId":      userId,
		"characterId": characterId,
	})

	if err != nil {
		fmt.Printf("[GO_SERVICE] Failed to marshal request body: %v\n", err)
		return nil, err
	}

	fmt.Printf("[GO_SERVICE] Making request to: %s\n", s.expressApiUrl+"/character/generate-mbti")
	fmt.Printf("[GO_SERVICE] Request body: %s\n", string(body))
	fmt.Printf("[GO_SERVICE] Express secret length: %d\n", len(s.expressSecret))
	fmt.Printf("[GO_SERVICE] Express secret first 10 chars: %s...\n", s.expressSecret[:min(10, len(s.expressSecret))])

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-mbti", bytes.NewBuffer(body))
	if err != nil {
		fmt.Printf("[GO_SERVICE] Failed to create request: %v\n", err)
		return nil, err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	fmt.Printf("[GO_SERVICE] Request headers: %v\n", req.Header)
	fmt.Printf("[GO_SERVICE] Sending request...\n")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		fmt.Printf("[GO_SERVICE] Failed to send request: %v\n", err)
		return nil, err
	}

	defer resp.Body.Close()

	fmt.Printf("[GO_SERVICE] Response status: %s\n", resp.Status)
	fmt.Printf("[GO_SERVICE] Response headers: %v\n", resp.Header)

	if resp.StatusCode != http.StatusOK {
		responseBody, readErr := io.ReadAll(resp.Body)
		if readErr != nil {
			fmt.Printf("[GO_SERVICE] Failed to read error response body: %v\n", readErr)
		} else {
			fmt.Printf("[GO_SERVICE] Failed response body: %s\n", string(responseBody))
		}
		fmt.Printf("[GO_SERVICE] Failed to generate MBTI: %s\n", resp.Status)
		return nil, fmt.Errorf("failed to generate MBTI: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		fmt.Printf("[GO_SERVICE] Failed to read response body: %v\n", err)
		return nil, err
	}

	fmt.Printf("[GO_SERVICE] Success response body: %s\n", string(body))
	fmt.Printf("[GO_SERVICE] === MBTI Generation Request Complete ===\n")

	return body, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func (s *CharacterService) SubmitOverallFeedback(userId string, feedback string, agentId string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":   userId,
		"feedback": feedback,
		"agentId":  agentId,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/submit-overall-feedback", bytes.NewBuffer(body))
	if err != nil {
		return err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to submit overall feedback: %s", resp.Status)
	}

	return nil
}
