package api

import (
	"agentapi/models"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"

	"github.com/gorilla/mux"
)

type AdminHandler struct {
	elizaApiUrl string
}

func NewAdminHandler(elizaApiUrl string) *AdminHandler {
	return &AdminHandler{elizaApiUrl: elizaApiUrl}
}

func (h *AdminHandler) GetAgentStatus(w http.ResponseWriter, r *http.Request) {
	url := fmt.Sprintf("%s/api/agents/agent-status?admin=true", h.elizaApiUrl)
	log.Printf("Getting agent status from for admins")
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}

	response, err := client.Do(request)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Write(responseBody)
}

// start any agent with the id given in the url as start/{id}
func (h *AdminHandler) StartAgent(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	log.Printf("Starting agent: %s", id)
	if id == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}
	url := fmt.Sprintf("%s/api/agents/%s", h.elizaApiUrl, id)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var elizaDeletionResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaDeletionResponse)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if !elizaDeletionResponse.Success {
		http.Error(w, elizaDeletionResponse.Error.Code, http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *AdminHandler) StopAgent(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	log.Printf("Stopping agent: %s", id)
	if id == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}
	url := fmt.Sprintf("%s/api/agents/%s", h.elizaApiUrl, id)
	request, err := http.NewRequest("PUT", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	response, err := client.Do(request)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var elizaDeletionResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &elizaDeletionResponse)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if !elizaDeletionResponse.Success {
		http.Error(w, elizaDeletionResponse.Error.Code, http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
