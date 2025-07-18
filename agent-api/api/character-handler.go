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
		AgentId    string          `json:"agentId"`
		FormValues json.RawMessage `json:"formValues"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	responseBody, err := h.characterService.CreateCharacter(requestBody.UserId, requestBody.AgentId, requestBody.FormValues)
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

func (h *CharacterHandler) GenerateMBTI(w http.ResponseWriter, r *http.Request) {
	fmt.Printf("[GO_HANDLER] === MBTI Handler Started ===\n")
	fmt.Printf("[GO_HANDLER] Request method: %s\n", r.Method)
	fmt.Printf("[GO_HANDLER] Request URL: %s\n", r.URL.String())
	fmt.Printf("[GO_HANDLER] Request headers: %v\n", r.Header)

	// get user id from auth
	user := middleware.GetAuthUser(r)
	if user == nil {
		fmt.Printf("[GO_HANDLER] Failed to get user ID from auth\n")
		http.Error(w, "Failed to get user ID from auth", http.StatusUnauthorized)
		return
	}

	fmt.Printf("[GO_HANDLER] Authenticated user ID: %s\n", user.ID)

	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Printf("[GO_HANDLER] Failed to read request body: %v\n", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	fmt.Printf("[GO_HANDLER] Request body: %s\n", string(body))

	var requestBody struct {
		UserId      string `json:"userId"`
		CharacterId string `json:"characterId"`
	}

	err = json.Unmarshal(body, &requestBody)
	if err != nil {
		fmt.Printf("[GO_HANDLER] Invalid request body: %v\n", err)
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	fmt.Printf("[GO_HANDLER] Parsed request - UserId: %s, CharacterId: %s\n", requestBody.UserId, requestBody.CharacterId)

	if requestBody.UserId != user.ID {
		fmt.Printf("[GO_HANDLER] Unauthorized - request userId (%s) != auth userId (%s)\n", requestBody.UserId, user.ID)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	fmt.Printf("[GO_HANDLER] Authorization successful, calling character service...\n")

	responseBody, err := h.characterService.GenerateMBTI(user.ID, requestBody.CharacterId)
	if err != nil {
		fmt.Printf("[GO_HANDLER] Character service error: %v\n", err)
		http.Error(w, "Failed to generate MBTI", http.StatusInternalServerError)
		return
	}

	fmt.Printf("[GO_HANDLER] Character service success, sending response...\n")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write(responseBody)

	fmt.Printf("[GO_HANDLER] === MBTI Handler Complete ===\n")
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
