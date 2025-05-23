package api

import (
	"agentapi/models"
	service "agentapi/services"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"github.com/gorilla/mux"
)

type ElizaHandler struct {
	elizaService *service.ElizaService
}

func NewElizaHandler(elizaService *service.ElizaService) *ElizaHandler {

	return &ElizaHandler{
		elizaService: elizaService,
	}
}

func (h *ElizaHandler) CreateAgent(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var character models.ElizaV2RawCharacterFile
	err = json.Unmarshal(body, &character)
	if err != nil {
		http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.CreateNewAgent(&character)
	if err != nil {
		http.Error(w, "Failed to create agent", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) StartAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	fmt.Println("starting agent", agentID)
}
