package api

import (
	"agentapi/middleware"
	service "agentapi/services"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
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
		UserId     string          `json:"userId"`
		FormValues json.RawMessage `json:"formValues"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	responseBody, err := h.characterService.CreateCharacter(requestBody.UserId, requestBody.FormValues)
	if err != nil {
		fmt.Println("Failed to create character: ", err)
		http.Error(w, "Failed to create character", http.StatusInternalServerError)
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
		UserId   string `json:"userId"`
		ImagePath string `json:"imagePath"`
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

	imageSummary, err := h.characterService.GenerateImageSummary(user.ID, requestBody.ImagePath)
	if err != nil {
		fmt.Println("Failed to generate image summary: ", err)
		http.Error(w, "Failed to generate image summary", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write(imageSummary)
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

func (h *CharacterHandler) GenerateFeedback(w http.ResponseWriter, r *http.Request) {
	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		fmt.Println("[GenerateFeedback] Failed to get user ID from auth")
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("[GenerateFeedback] Failed to read request body: ", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var requestBody struct {
		UserId     string          `json:"userId"`
		FormValues json.RawMessage `json:"formValues"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		fmt.Println("[GenerateFeedback] Invalid request body: ", err)
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if requestBody.UserId != user.ID {
		fmt.Println("[GenerateFeedback] Unauthorized")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	responseBody, err := h.characterService.GenerateFeedback(user.ID, requestBody.FormValues)
	if err != nil {
		fmt.Println("[GenerateFeedback] Failed to generate feedback: ", err)
		http.Error(w, "Failed to generate feedback", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write(responseBody)
}
