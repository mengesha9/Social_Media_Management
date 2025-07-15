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

func (s *CharacterService) GenerateImageSummary(userId string, imagePath string) ([]byte, error) {
	body, err := json.Marshal(map[string]interface{}{
		"userId": userId,
		"imagePath": imagePath,
	})

	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-image-summary", bytes.NewBuffer(body))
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
		return nil, fmt.Errorf("failed to generate image summary: %s", resp.Status)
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
