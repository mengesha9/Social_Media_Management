package api

import (
	"agentapi/models"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"

	"github.com/gorilla/mux"
)

type AdminHandler struct {
	sigmaApiUrl string
	sigmaSecret string
}

func CreateAdminHandler(sigmaApiUrl string) *AdminHandler {
	sigmaSecret := os.Getenv("SIGMA_SECRET")
	if sigmaSecret == "" {
		log.Fatalf("SIGMA_SECRET is not set")
	}
	return &AdminHandler{
		sigmaApiUrl: sigmaApiUrl,
		sigmaSecret: sigmaSecret,
	}
}

func (h *AdminHandler) GetAgentStatus(w http.ResponseWriter, r *http.Request) {
	url := fmt.Sprintf("%s/status", h.sigmaApiUrl)
	log.Printf("Getting agent status for admins from: %s", url)
	request, err := http.NewRequest("GET", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", h.sigmaSecret)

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

	w.Header().Set("Content-Type", "application/json")
	w.Write(responseBody)
}

// start any agent with the id given in the url as start/{id}
func (h *AdminHandler) StartAgent(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	log.Printf("Admin starting agent: %s", id)
	if id == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}
	url := fmt.Sprintf("%s/agents/start/%s", h.sigmaApiUrl, id)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", h.sigmaSecret)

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

	var sigmaResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &sigmaResponse)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if !sigmaResponse.Success {
		http.Error(w, sigmaResponse.Error, http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *AdminHandler) StopAgent(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	log.Printf("Admin stopping agent: %s", id)
	if id == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}
	url := fmt.Sprintf("%s/agents/stop/%s", h.sigmaApiUrl, id)
	request, err := http.NewRequest("POST", url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-Sigma-Secret", h.sigmaSecret)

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

	var sigmaResponse models.ElizaV2BasicResponse
	err = json.Unmarshal(responseBody, &sigmaResponse)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if !sigmaResponse.Success {
		http.Error(w, sigmaResponse.Error, http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
