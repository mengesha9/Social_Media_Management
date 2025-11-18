package service

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
)

type ToneService struct {
	sigmaSecret string
	sigmaApiUrl string
}

func NewToneService(sigmaSecret string, sigmaApiUrl string) *ToneService {
	return &ToneService{
		sigmaSecret: sigmaSecret,
		sigmaApiUrl: sigmaApiUrl,
	}
}

// GetToneAnalytics gets tone performance analytics from Sigma Engine
func (s *ToneService) GetToneAnalytics(agentID string, timeframe string) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-analytics/%s?timeframe=%s", s.sigmaApiUrl, agentID, timeframe)

	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// GetTonePresets gets all tone presets from Sigma Engine
func (s *ToneService) GetTonePresets(agentID string) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-presets/%s", s.sigmaApiUrl, agentID)

	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// CreateTonePreset creates a new tone preset in Sigma Engine
func (s *ToneService) CreateTonePreset(requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-presets", s.sigmaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// ActivateTonePreset activates a tone preset in Sigma Engine
func (s *ToneService) ActivateTonePreset(presetID string, requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-presets/%s/activate", s.sigmaApiUrl, presetID)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// DeleteTonePreset deletes a tone preset in Sigma Engine
func (s *ToneService) DeleteTonePreset(presetID string) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-presets/%s", s.sigmaApiUrl, presetID)

	request, err := http.NewRequest("DELETE", url, nil)
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// ApplyToneRecommendations applies recommended tone weights in Sigma Engine
func (s *ToneService) ApplyToneRecommendations(requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-analytics/apply-recommendations", s.sigmaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}

// TrackToneSelection tracks a tone variant selection in Sigma Engine
func (s *ToneService) TrackToneSelection(requestBody []byte) ([]byte, error) {
	url := fmt.Sprintf("%s/tone-analytics/track-selection", s.sigmaApiUrl)

	request, err := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", s.sigmaSecret)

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

	if response.StatusCode != 200 {
		return nil, fmt.Errorf("sigma engine returned status %d: %s", response.StatusCode, string(responseBody))
	}

	return responseBody, nil
}
