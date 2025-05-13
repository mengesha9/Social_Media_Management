package action

import (
	"agentapi/middleware"
	"agentapi/models"
	"agentapi/services/actions"
	"encoding/json"
	"io"
	"log"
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

	if action.Type == models.ActionTypePost && action.Data.PostContent == "" {
		http.Error(w, "Missing post content on a post type action", http.StatusBadRequest)
		return
	}
	if action.Type == models.ActionTypeReply && (action.Data.ReplyContent == "" || action.Data.Tweet.ID == "" || action.Data.Tweet.Author == "" || action.Data.PostContent == "") {
		http.Error(w, "Missing reply content, tweet ID, or tweet author on a reply type action", http.StatusBadRequest)
		return
	}
	if action.Type == models.ActionTypeRepost && action.Data.Tweet.ID == "" {
		http.Error(w, "Missing tweet ID on a repost type action", http.StatusBadRequest)
		return
	}
	if action.Type == models.ActionTypeLike && action.Data.Tweet.ID == "" {
		http.Error(w, "Missing tweet ID on a like type action", http.StatusBadRequest)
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
	id := mux.Vars(r)["id"]
	if id == "" {
		log.Printf("missing action ID")
		http.Error(w, "Missing action ID", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		log.Printf("missing user")
		http.Error(w, "Missing user", http.StatusBadRequest)
		return
	}

	userID := user.ID

	// this also has a body with:  { time: "instant" | "auto" | type Date }
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("error reading body: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var approveAction struct {
		Time interface{} `json:"time"`
	}
	err = json.Unmarshal(body, &approveAction)
	if err != nil {
		log.Printf("error unmarshalling approve action: %v", err)
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	var postTime time.Time
	if approveAction.Time == "instant" {
		postTime = time.Now()
	} else if approveAction.Time == "auto" {
		// Get the next available time slot
		postTime, err = h.actionsService.GetNextAvailableTimeSlot(r.Context(), id, userID)
		if err != nil {
			log.Printf("error getting next available time slot: %v", err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
	} else {
		// Try to parse as ISO date string
		postTime, err = time.Parse(time.RFC3339, approveAction.Time.(string))
		if err != nil {
			log.Printf("invalid time value: %v", approveAction.Time)
			http.Error(w, "Invalid time value", http.StatusBadRequest)
			return
		}
	}

	err = h.actionsService.ApproveAction(r.Context(), id, postTime)
	if err != nil {
		log.Printf("error approving action: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *ActionsHandler) CancelPendingAction(w http.ResponseWriter, r *http.Request) {
	// Get the user information from the auth middleware
	user := middleware.GetAuthUser(r)
	if user == nil {
		log.Printf("CancelPendingAction: Missing authenticated user")
		http.Error(w, "Missing user authentication", http.StatusUnauthorized)
		return
	}

	// Get the action ID from the URL
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("CancelPendingAction: Missing action ID in request from user %s", user.ID)
		http.Error(w, "Missing action ID", http.StatusBadRequest)
		return
	}

	log.Printf("CancelPendingAction: User %s requesting to cancel action %s", user.ID, id)

	err := h.actionsService.CancelPendingAction(r.Context(), id)
	if err != nil {
		log.Printf("CancelPendingAction: Error canceling pending action %s for user %s: %v", id, user.ID, err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	log.Printf("CancelPendingAction: Successfully canceled action %s for user %s", id, user.ID)
	w.WriteHeader(http.StatusOK)
}
