package service

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
)

type AuthService struct {
	expressApiUrl string
	expressSecret string
}

func NewAuthService(expressApiUrl string, expressSecret string) *AuthService {
	return &AuthService{
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

func (s *AuthService) VerifyUser(username, email, password, userID string) (int, error) {
	requestBody := map[string]string{
		"username": username,
		"email":    email,
		"password": password,
		"userId":   userID,
	}
	jsonBody, err := json.Marshal(requestBody)
	if err != nil {
		return 2, err
	}

	request, err := http.NewRequest("POST", s.expressApiUrl+"/users/verify", bytes.NewBuffer(jsonBody))
	if err != nil {
		return 2, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Express-Secret", s.expressSecret)

	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return 2, err
	}

	defer response.Body.Close()

	body, err := io.ReadAll(response.Body)
	if err != nil {
		return 2, err
	}

	var verifyData struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	}

	if err := json.Unmarshal(body, &verifyData); err != nil {
		return 2, err
	}

	return verifyData.Code, nil
}
