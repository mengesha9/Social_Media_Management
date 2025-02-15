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

func CreatePendingTweet(w http.ResponseWriter, r *http.Request) {
    var req agent.CreatePendingTweetRequest
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        log.Printf("error decoding request: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    // Validate request based on type
    if req.Type == "reply" && req.Metadata.ReplyTo == nil {
        log.Printf("reply type requires replyTo metadata")
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    tweetID := uuid.New()
    err := tweets.CreatePendingTweet(tweetID, req)
    if err != nil {
        log.Printf("error creating pending tweet: %v", err)
        w.WriteHeader(http.StatusInternalServerError)
        return
    }

    json.NewEncoder(w).Encode(map[string]string{
        "pendingTweetId": tweetID.String(),
    })
}

func GetTweetStatus(w http.ResponseWriter, r *http.Request) {
    vars := mux.Vars(r)
    id, ok := vars["id"]
    if !ok {
        log.Printf("id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    tweetID, err := uuid.Parse(id)
    if err != nil {
        log.Printf("error parsing id as UUID: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    userID := r.Header.Get("X-User-ID")
    agentID := r.Header.Get("X-Agent-ID")
    if userID == "" {
        log.Printf("user id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    if agentID == "" {
        log.Printf("agent id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    status, err := tweets.GetTweetStatus(tweetID, userID, agentID)

    if err != nil {
        log.Printf("error getting tweet status: %v", err)
        w.WriteHeader(http.StatusInternalServerError)
        return
    }

    json.NewEncoder(w).Encode(map[string]string{
        "status": status,
    })
}

func UpdateTweetPosted(w http.ResponseWriter, r *http.Request) {
    vars := mux.Vars(r)
    id, ok := vars["id"]
    if !ok {
        log.Printf("id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    userID := r.Header.Get("X-User-ID")
    agentID := r.Header.Get("X-Agent-ID")
    if userID == "" {
        log.Printf("user id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    if agentID == "" {
        log.Printf("agent id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    tweetID, err := uuid.Parse(id)
    if err != nil {
        log.Printf("error parsing id as UUID: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    var req agent.UpdateTweetStatusRequest
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        log.Printf("error decoding request: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    err = tweets.UpdateTweetPosted(tweetID, userID, agentID, req.TweetID, req.TweetURL)
    if err != nil {
        log.Printf("error updating tweet status: %v", err)
        w.WriteHeader(http.StatusInternalServerError)
        return
    }

    w.WriteHeader(http.StatusOK)
}

func ApprovePendingTweet(w http.ResponseWriter, r *http.Request) {
    vars := mux.Vars(r)
    id, ok := vars["id"]
    if !ok {
        log.Printf("id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    userID := r.Header.Get("X-User-ID")
    agentID := r.Header.Get("X-Agent-ID")
    if userID == "" {
        log.Printf("user id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    if agentID == "" {
        log.Printf("agent id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    tweetID, err := uuid.Parse(id)
    if err != nil {
        log.Printf("error parsing id as UUID: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    err = tweets.ApprovePendingTweet(tweetID, userID, agentID)
    if err != nil {
        log.Printf("error approving pending tweet: %v", err)
        w.WriteHeader(http.StatusInternalServerError)
        return
    }

    w.WriteHeader(http.StatusOK)
}



func ListenTweetStatus(w http.ResponseWriter, r *http.Request) {
    vars := mux.Vars(r)
    id, ok := vars["id"]
    if !ok {
        log.Printf("id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    userID := r.Header.Get("X-User-ID")
    agentID := r.Header.Get("X-Agent-ID")
    if userID == "" {
        log.Printf("user id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    if agentID == "" {
        log.Printf("agent id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    tweetID, err := uuid.Parse(id)

    if err != nil {
        log.Printf("error parsing id as UUID: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }

    statusChan := make(chan string, 1)
    
    callback := func(status string) error {
        statusChan <- status
        return nil
    }

    go func() {
        if err := tweets.ListenForTweetUpdates(tweetID, userID, agentID, callback); err != nil {
            log.Printf("error in tweet listener: %v", err)
            statusChan <- "error"
        }
    }()

    select {
    case status := <-statusChan:
        if status == "error" {
            w.WriteHeader(http.StatusInternalServerError)
            return
        }
        json.NewEncoder(w).Encode(map[string]string{
            "status": status,
        })
    case <-r.Context().Done():
        log.Printf("client disconnected while waiting for tweet status")
    }
} 

func AddAction(w http.ResponseWriter, r *http.Request) {
    vars := mux.Vars(r)
    id, ok := vars["id"]
    if !ok {
        log.Printf("id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }
    
    tweetId := id
    if tweetId == "" {
        log.Printf("tweet id not provided")
        w.WriteHeader(http.StatusBadRequest)
        return
    }
    userID := r.Header.Get("X-User-ID")

    agentID := r.Header.Get("X-Agent-ID")
    if userID == "" {
        log.Printf("user id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    if agentID == "" {
        log.Printf("agent id not provided in header")
        w.WriteHeader(http.StatusUnauthorized)
        return
    }

    var req agent.AddActionRequest
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        log.Printf("error decoding request: %v", err)
        w.WriteHeader(http.StatusBadRequest)
        return
    }
    
    err := tweets.AddAction(tweetId, userID, agentID, req)

    if err != nil {
        log.Printf("error adding action: %v", err)
        w.WriteHeader(http.StatusInternalServerError)
        return
    }

    
    w.WriteHeader(http.StatusOK)    
}
    
