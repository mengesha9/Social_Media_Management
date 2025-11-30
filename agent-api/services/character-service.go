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
	elizaUrl      string
	elizaSecret   string
}

func NewCharacterService(elizaService *ElizaService, expressApiUrl string, expressSecret string, elizaUrl string, elizaSecret string) *CharacterService {
	return &CharacterService{
		elizaService:  elizaService,
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
		elizaUrl:      elizaUrl,
		elizaSecret:   elizaSecret,
	}
}

func (s *CharacterService) CreateCharacter(onboardingId string) ([]byte, error) {
	// later we will add rpc with the express-api, but for now we will just
	// directly call the url http://host.docker.internal/character/create
	// with the body { username: string, name: string, websites: string[], userId: string }

	body, err := json.Marshal(map[string]interface{}{
		"onboardingId": onboardingId,
	})

	if err != nil {
		return nil, err
	}

	fmt.Println("sending request to express-api")

	req, err := http.NewRequest("POST", s.elizaUrl+"/create-agent", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Sigma-Secret", s.elizaSecret)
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

func (s *CharacterService) UpdateCharacter(onboardingId string, changedFields []string) ([]byte, error) {
	body, err := json.Marshal(map[string]interface{}{
		"onboardingId":  onboardingId,
		"changedFields": changedFields,
	})

	if err != nil {
		return nil, err
	}

	fmt.Println("sending request to sigma-engine /update-agent")

	req, err := http.NewRequest("POST", s.elizaUrl+"/update-agent", bytes.NewBuffer(body))
	if err != nil {
		return nil, err
	}

	req.Header.Set("X-Sigma-Secret", s.elizaSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to update character: %s", resp.Status)
	}

	body, err = io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	return body, nil
}

func (s *CharacterService) GeneratePosts(userId string) ([]byte, error) {
	// Delegate to eliza service which has proper sigma-engine integration
	body, err := json.Marshal(map[string]interface{}{
		"userId": userId,
	})
	if err != nil {
		return nil, err
	}

	return s.elizaService.GenerateOnboardingPosts(body)
}

func (s *CharacterService) GenerateImageSummary(userId string, uploadedImages []string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":         userId,
		"uploadedImages": uploadedImages,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-image-summary", bytes.NewBuffer(body))
	if err != nil {
		return err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		fmt.Println("Error generating image summary:", err)
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		fmt.Printf("Failed to generate image summary: %s\n", resp.Status)
		return fmt.Errorf("failed to generate image summary: %s", resp.Status)
	}

	return nil

}

func (s *CharacterService) GenerateDocumentSummary(userId string, uploadedDocuments []string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":            userId,
		"uploadedDocuments": uploadedDocuments,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/generate-document-summary", bytes.NewBuffer(body))
	if err != nil {
		return err
	}

	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		fmt.Println("Error generating document summary:", err)
		return err
	}

	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		fmt.Printf("Failed to generate document summary: %s\n", resp.Status)
		return fmt.Errorf("failed to generate document summary: %s", resp.Status)
	}

	return nil

}

func (s *CharacterService) GenerateReplies(userId string) ([]byte, error) {
	// Delegate to eliza service which has proper sigma-engine integration
	body, err := json.Marshal(map[string]interface{}{
		"userId": userId,
	})
	if err != nil {
		return nil, err
	}

	return s.elizaService.GenerateOnboardingReplies(body)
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

func (s *CharacterService) SetDailyTopics(userId string, agentId string, requestBody []byte) error {
	var requestData map[string]interface{}
	err := json.Unmarshal(requestBody, &requestData)
	if err != nil {
		fmt.Printf("[CharacterService] Failed to unmarshal request body: %v\n", err)
		fmt.Printf("[CharacterService] Request body: %s\n", string(requestBody))
		return fmt.Errorf("failed to parse request body: %v", err)
	}

	requestData["userId"] = userId
	requestData["agentId"] = agentId

	body, err := json.Marshal(requestData)
	if err != nil {
		fmt.Printf("[CharacterService] Failed to marshal request data: %v\n", err)
		return fmt.Errorf("failed to marshal request data: %v", err)
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/set-daily-topics", bytes.NewBuffer(body))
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
		return fmt.Errorf("failed to set daily topics: %s", resp.Status)
	}

	return nil
}

func (s *CharacterService) ClearDailyTopics(userId string, agentId string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":  userId,
		"agentId": agentId,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/clear-daily-topics", bytes.NewBuffer(body))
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
		return fmt.Errorf("failed to clear daily topics: %s", resp.Status)
	}

	return nil
}

func (s *CharacterService) SetEngagementRules(userId string, agentId string, rules []map[string]string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":  userId,
		"agentId": agentId,
		"rules":   rules,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/set-engagement-rules", bytes.NewBuffer(body))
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
		return fmt.Errorf("failed to set engagement rules: %s", resp.Status)
	}

	return nil
}

func (s *CharacterService) ClearEngagementRules(userId string, agentId string) error {
	body, err := json.Marshal(map[string]interface{}{
		"userId":  userId,
		"agentId": agentId,
	})

	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", s.expressApiUrl+"/character/clear-engagement-rules", bytes.NewBuffer(body))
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
		return fmt.Errorf("failed to clear engagement rules: %s", resp.Status)
	}

	return nil
}
