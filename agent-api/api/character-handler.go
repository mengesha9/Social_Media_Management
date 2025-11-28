package api

import (
	"agentapi/middleware"
	service "agentapi/services"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"github.com/gorilla/mux"
)

type CharacterHandler struct {
	characterService *service.CharacterService
}

func NewCharacterHandler(characterService *service.CharacterService) *CharacterHandler {
	return &CharacterHandler{
		characterService: characterService,
	}
}

func (h *CharacterHandler) CreateCharacter(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	fmt.Println("body creating agent")

	var requestBody struct {
		OnboardingId string `json:"onboardingId"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	responseBody, err := h.characterService.CreateCharacter(requestBody.OnboardingId)
	if err != nil {
		fmt.Println("Failed to create character: ", err)
		http.Error(w, "Failed to create character", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write(responseBody)
}

func (h *CharacterHandler) UpdateCharacter(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		OnboardingId  string   `json:"onboardingId"`
		ChangedFields []string `json:"changedFields"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	fmt.Println("Updating character for onboarding:", requestBody.OnboardingId)
	fmt.Println("Changed fields:", requestBody.ChangedFields)

	responseBody, err := h.characterService.UpdateCharacter(requestBody.OnboardingId, requestBody.ChangedFields)
	if err != nil {
		fmt.Println("Failed to update character: ", err)
		http.Error(w, "Failed to update character", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write(responseBody)
}

func (h *CharacterHandler) GeneratePosts(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	posts, err := h.characterService.GeneratePosts(user.ID)
	if err != nil {
		fmt.Println("Failed to generate posts: ", err)
		http.Error(w, "Failed to generate posts", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write(posts)
}

func (h *CharacterHandler) GenerateImageSummary(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		UserId         string   `json:"userId"`
		UploadedImages []string `json:"uploadedImages"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if requestBody.UserId != user.ID {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	err = h.characterService.GenerateImageSummary(user.ID, requestBody.UploadedImages)
	if err != nil {
		fmt.Println("Failed to generate image summary: ", err)
		http.Error(w, "Failed to generate image summary", http.StatusInternalServerError)
		return
	}

	fmt.Println("Generated image summary successfully")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Image summary generated successfully"))
}

func (h *CharacterHandler) GenerateDocumentSummary(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		UserId            string   `json:"userId"`
		UploadedDocuments []string `json:"uploadedDocuments"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if requestBody.UserId != user.ID {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	err = h.characterService.GenerateDocumentSummary(user.ID, requestBody.UploadedDocuments)
	if err != nil {
		fmt.Println("Failed to generate document summary: ", err)
		http.Error(w, "Failed to generate document summary", http.StatusInternalServerError)
		return
	}

	fmt.Println("Generated document summary successfully")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Document summary generated successfully"))
}

func (h *CharacterHandler) GenerateReplies(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	replies, err := h.characterService.GenerateReplies(user.ID)
	if err != nil {
		http.Error(w, "Failed to generate replies", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write(replies)
}

func (h *CharacterHandler) SubmitOverallFeedback(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		Feedback string `json:"feedback"`
		AgentId  string `json:"agentId"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	err = h.characterService.SubmitOverallFeedback(user.ID, requestBody.Feedback, requestBody.AgentId)
	if err != nil {
		http.Error(w, "Failed to submit overall feedback", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Overall feedback submitted"))
}

func (h *CharacterHandler) SetDailyTopics(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	// get agent id from URL path
	vars := mux.Vars(r)
	agentId := vars["id"]
	if agentId == "" {
		http.Error(w, "Missing agent ID in URL", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		Topics    []string `json:"topics"`
		ExpiresAt string   `json:"expiresAt"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	err = h.characterService.SetDailyTopics(user.ID, agentId, requestBody.Topics, requestBody.ExpiresAt)
	if err != nil {
		fmt.Println("Failed to set daily topics: ", err)
		http.Error(w, "Failed to set daily topics", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"success": true}`))
}

func (h *CharacterHandler) ClearDailyTopics(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	// get agent id from URL path
	vars := mux.Vars(r)
	agentId := vars["id"]
	if agentId == "" {
		http.Error(w, "Missing agent ID in URL", http.StatusBadRequest)
		return
	}

	err := h.characterService.ClearDailyTopics(user.ID, agentId)
	if err != nil {
		fmt.Println("Failed to clear daily topics: ", err)
		http.Error(w, "Failed to clear daily topics", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"success": true}`))
}

func (h *CharacterHandler) SetEngagementRules(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	// get agent id from URL path
	vars := mux.Vars(r)
	agentId := vars["id"]
	if agentId == "" {
		http.Error(w, "Missing agent ID in URL", http.StatusBadRequest)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		Rules []map[string]string `json:"rules"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	err = h.characterService.SetEngagementRules(user.ID, agentId, requestBody.Rules)
	if err != nil {
		fmt.Println("Failed to set engagement rules: ", err)
		http.Error(w, "Failed to set engagement rules", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"success": true}`))
}

func (h *CharacterHandler) ClearEngagementRules(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	// get agent id from URL path
	vars := mux.Vars(r)
	agentId := vars["id"]
	if agentId == "" {
		http.Error(w, "Missing agent ID in URL", http.StatusBadRequest)
		return
	}

	err := h.characterService.ClearEngagementRules(user.ID, agentId)
	if err != nil {
		fmt.Println("Failed to clear engagement rules: ", err)
		http.Error(w, "Failed to clear engagement rules", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"success": true}`))
}
