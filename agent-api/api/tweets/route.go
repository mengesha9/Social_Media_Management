package tweets

import (
	"encoding/json"
	"log"
	"net/http"

	"agentapi/api/agent"
	"agentapi/services/tweets"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
)

type TweetsHandler struct {
	tweetsService *tweets.AgentService
}

func NewTweetsHandler(tweetsService *tweets.AgentService) *TweetsHandler {
	return &TweetsHandler{
		tweetsService: tweetsService,
	}
}

func (h *TweetsHandler) CreatePendingTweet(w http.ResponseWriter, r *http.Request) {
	var req agent.CreatePendingTweetRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Printf("error decoding request: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	// required fields
	if req.Type == "" || req.Status == "" || req.Client == "" || req.AgentID == "" {
		log.Printf("missing required fields")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	// Validate request based on type
	if req.Type == "reply" {
		// For reply type, validate reply metadata
		replyData, ok := req.Data.(map[string]interface{})
		if !ok {
			log.Printf("invalid reply data format")
			w.WriteHeader(http.StatusBadRequest)
			return
		}

		// Check required fields for reply
		requiredFields := []string{"postId", "postAuthorId", "postContent", "replyContent"}
		for _, field := range requiredFields {
			if _, exists := replyData[field]; !exists {
				log.Printf("missing required field for reply: %s", field)
				w.WriteHeader(http.StatusBadRequest)
				return
			}
		}
	} else if req.Type == "post" {
		// For post type, validate post metadata
		postData, ok := req.Data.(map[string]interface{})
		if !ok {
			log.Printf("invalid post data format")
			w.WriteHeader(http.StatusBadRequest)
			return
		}

		// Check required field for post
		if _, exists := postData["postContent"]; !exists {
			log.Printf("missing required field for post: postContent")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
	} else if req.Type == "like" || req.Type == "repost" {
		likeData, ok := req.Data.(map[string]interface{})
		if !ok {
			log.Printf("invalid reply data format")
			w.WriteHeader(http.StatusBadRequest)
			return
		}

		if _, exists := likeData["postId"]; !exists {
			log.Printf("missing required field for post: postId")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
	} else {
		log.Printf("invalid tweet type: %s", req.Type)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	err := h.tweetsService.CreatePendingTweet(req)
	if err != nil {
		log.Printf("error creating pending tweet: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(map[string]string{
		"pendingTweetId": "",
	})
}

func (h *TweetsHandler) ApprovePendingTweet(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("id not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	rowId, err := uuid.Parse(id)
	if err != nil {
		log.Printf("error parsing id as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	err = h.tweetsService.ApprovePendingTweet(rowId)
	if err != nil {
		log.Printf("error approving pending tweet: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *TweetsHandler) AddAction(w http.ResponseWriter, r *http.Request) {
	var req agent.CreateActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Printf("error decoding request: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	if req.Type == "" || req.Status == "" || req.Client == "" || req.AgentID == "" {
		log.Printf("missing required fields")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	if req.Data.PostID == "" || req.Data.PostAuthorID == "" || req.Data.PostContent == "" {
		log.Printf("missing required data fields")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	err := h.tweetsService.AddAction(req.Data.PostID, req)
	if err != nil {
		log.Printf("error adding action: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
