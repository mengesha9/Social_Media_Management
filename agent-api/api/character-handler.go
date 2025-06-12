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
		Username string   `json:"username"`
		Name     string   `json:"name"`
		UserId   string   `json:"userId,omitempty"`
		Websites []string `json:"websites,omitempty"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if requestBody.Username == "" {
		http.Error(w, "Username is required", http.StatusBadRequest)
		return
	}

	if requestBody.Name == "" {
		http.Error(w, "Name is required", http.StatusBadRequest)
		return
	}

	responseBody, err := h.characterService.CreateCharacter(requestBody.Username, requestBody.Name, requestBody.Websites, requestBody.UserId)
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
