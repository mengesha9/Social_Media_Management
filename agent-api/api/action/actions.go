package action

import (
	"agentapi/models"
	"agentapi/services/actions"
	"encoding/json"
	"io"
	"net/http"
	"time"

	"github.com/gorilla/mux"
)

type ActionsHandler struct {
	actionsService *actions.ActionsService
}

func NewActionsHandler(actionsService *actions.ActionsService) *ActionsHandler {
	return &ActionsHandler{
		actionsService: actionsService,
	}
}

func (h *ActionsHandler) RegisterAction(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var action models.Action
	err = json.Unmarshal(body, &action)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	err = h.actionsService.RegisterAction(r.Context(), action)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ActionsHandler) ApprovePendingAction(w http.ResponseWriter, r *http.Request) {
	// this has to be a post request with the id of the action to approve
	id := r.URL.Query().Get("id")
	if id == "" {
		http.Error(w, "Missing action ID", http.StatusBadRequest)
		return
	}
	// this also has a body with:  { time: "instant" | "auto" | type Date }
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var approveAction struct {
		Time interface{} `json:"time"`
	}
	err = json.Unmarshal(body, &approveAction)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	var postTime time.Time
	switch t := approveAction.Time.(type) {
	case string:
		if t == "instant" {
			postTime = time.Now()
		} else if t == "auto" {
			// Get the next available time slot
			postTime, err = h.actionsService.GetNextAvailableTimeSlot(r.Context(), id)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		} else {
			http.Error(w, "Invalid time value", http.StatusBadRequest)
			return
		}
	case map[string]interface{}:
		// This is a Date object from JSON
		timeStr, ok := t["time"].(string)
		if !ok {
			http.Error(w, "Invalid date format", http.StatusBadRequest)
			return
		}
		postTime, err = time.Parse(time.RFC3339, timeStr)
		if err != nil {
			http.Error(w, "Invalid date format", http.StatusBadRequest)
			return
		}
	default:
		http.Error(w, "Invalid time format", http.StatusBadRequest)
		return
	}

	err = h.actionsService.ApproveAction(r.Context(), id, postTime)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ActionsHandler) CancelPendingAction(w http.ResponseWriter, r *http.Request) {
	// Get the action ID from the URL
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		http.Error(w, "Missing action ID", http.StatusBadRequest)
		return
	}

	err := h.actionsService.CancelPendingAction(r.Context(), id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
