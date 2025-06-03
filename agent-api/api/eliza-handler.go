package api

import (
	"agentapi/api/client"
	"agentapi/middleware"
	"agentapi/models"
	service "agentapi/services"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"

	"github.com/gorilla/mux"
)

type ElizaHandler struct {
	elizaService *service.ElizaService
	apiClient    *client.Client
}

func NewElizaHandler(elizaService *service.ElizaService, apiClient *client.Client) *ElizaHandler {
	return &ElizaHandler{
		elizaService: elizaService,
		apiClient:    apiClient,
	}
}

func (h *ElizaHandler) GetAgentStatus(w http.ResponseWriter, r *http.Request) {
	// if no agentIds query param is provided, we will get status of all agents for that user
	queryParams := r.URL.Query()
	agentIds := queryParams.Get("agentIds")

	if agentIds != "" {
		agentIdsArray := strings.Split(agentIds, ",")
		if len(agentIdsArray) == 0 {
			http.Error(w, "No agentIds provided", http.StatusBadRequest)
			return
		}

		response, err := h.elizaService.GetAgentStatus(agentIdsArray, "")
		if err != nil {
			http.Error(w, "Failed to get agent status", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Write(response)
	} else {
		user := middleware.GetAuthUser(r)
		if user == nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}

		if user.ID == "" {
			log.Println("User ID not found, ??? This shouldn't ever happen")
			http.Error(w, "User ID not found", http.StatusInternalServerError)
			return
		}

		response, err := h.elizaService.GetAgentStatus([]string{}, user.ID)
		if err != nil {
			http.Error(w, "Failed to get agent status", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Write(response)
	}
}

func (h *ElizaHandler) CreateAgent(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		fmt.Println("Failed to read request body", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	var character models.ElizaV2Character
	err = json.Unmarshal(body, &character)
	if err != nil {
		fmt.Println("Failed to unmarshal request body", err)
		http.Error(w, "Failed to unmarshal request body", http.StatusBadRequest)
		return
	}

	response, err := h.elizaService.CreateAgent(&character)
	if err != nil {
		fmt.Println("Failed to create agent", err)
		http.Error(w, "Failed to create agent", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

func (h *ElizaHandler) DeleteAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// uncomment at some point
	// ctx := r.Context()
	// apiUser, err := h.apiClient.GetUser(ctx, user.ID)
	// if err != nil {
	// 	http.Error(w, "Failed to get user", http.StatusInternalServerError)
	// 	return
	// }

	// found := false
	// for _, agent := range *apiUser.Agents {
	// 	if agent.Id.String() == agentID {
	// 		found = true
	// 		break
	// 	}
	// }

	// if !found {
	// 	http.Error(w, "Agent not found", http.StatusNotFound)
	// 	return
	// }

	err := h.elizaService.DeleteAgent(agentID)
	if err != nil {
		fmt.Println("Failed to delete agent with eliza: ", err)
		http.Error(w, "Failed to delete agent", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) StartAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.StartAgent(agentID)
	if err != nil {
		if strings.Contains(err.Error(), "ACCOUNT_BLOCKED") {
			http.Error(w, "ACCOUNT_BLOCKED", http.StatusUnauthorized)
			return
		}

		fmt.Println("Failed to start agent with eliza: ", err)
		http.Error(w, "Failed to start agent", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) StopAgent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["id"]

	if agentID == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.StopAgent(agentID)
	if err != nil {
		fmt.Println("Failed to stop agent with eliza: ", err)
		http.Error(w, "Failed to stop agent", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ElizaHandler) ApproveAction(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	actionID := vars["id"]

	if actionID == "" {
		http.Error(w, "Action ID is required", http.StatusBadRequest)
		return
	}

	err := h.elizaService.ApproveAction(actionID)
	if err != nil {
		fmt.Println("Failed to approve action with eliza: ", err)
		http.Error(w, "Failed to approve action", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
