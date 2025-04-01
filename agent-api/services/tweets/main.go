package tweets

import (
	"agentapi/api/agent"
	"agentapi/services/analytics"
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/google/uuid"
)

type PendingTweet struct {
	ID        uuid.UUID `json:"id"`
	AgentID   string    `json:"agentId"`
	Type      string    `json:"type"`
	Status    string    `json:"status"`
	Client    string    `json:"client"`
	Data      TweetData `json:"data"`
	UpdatedAt time.Time `json:"updatedAt"`
	CreatedAt time.Time `json:"createdAt"`
}

type TweetData struct {
	PostContent  string `json:"postContent,omitempty"`
	PostID       string `json:"postId,omitempty"`
	PostAuthorID string `json:"postAuthorId,omitempty"`
	ReplyContent string `json:"replyContent,omitempty"`
}

type AgentService struct {
	db               *sql.DB
	analyticsService *analytics.AnalyticsService
}

func NewAgentService(db *sql.DB, analyticsService *analytics.AnalyticsService) *AgentService {
	return &AgentService{db: db, analyticsService: analyticsService}
}
func (s *AgentService) CreatePendingTweet(req agent.CreatePendingTweetRequest) error {
	// Convert the generic data map to our structured format
	dataJSON, err := json.Marshal(req.Data)
	if err != nil {
		return fmt.Errorf("failed to marshal tweet data: %v", err)
	}

	// SQL query to insert the pending tweet
	query := `
        INSERT INTO actions (
            agent_id, type, status, client, data
        ) VALUES (
			$1, $2, $3, $4, $5	
        )
    `

	_, err = s.db.Exec(query,
		req.AgentID,
		req.Type,
		"pending",
		req.Client,
		dataJSON,
	)

	if err != nil {
		return fmt.Errorf("error creating pending tweet: %v", err)
	}

	return nil
}

func (s *AgentService) ApprovePendingTweet(rowId uuid.UUID) error {
	row := s.db.QueryRow("SELECT id, agent_id, type, status, client, data, updated_at, created_at FROM actions WHERE id = $1", rowId)

	var tweet PendingTweet
	var dataJSON []byte
	err := row.Scan(
		&tweet.ID,
		&tweet.AgentID,
		&tweet.Type,
		&tweet.Status,
		&tweet.Client,
		&dataJSON,
		&tweet.UpdatedAt,
		&tweet.CreatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return fmt.Errorf("tweet not found")
		}
		return fmt.Errorf("error scanning tweet data: %v", err)
	}

	if time.Since(tweet.CreatedAt) > 24*time.Hour {
		return fmt.Errorf("tweet is more than 24 hours old and cannot be approved")
	}
	// Unmarshal the JSON data into the Data field
	if err := json.Unmarshal(dataJSON, &tweet.Data); err != nil {
		return fmt.Errorf("error unmarshaling tweet data: %v", err)
	}

	// Check if tweet is more than 24 hours old

	// Create the specific payload Eliza expects
	elizaPayload := struct {
		Type        string `json:"type"`
		PostContent string `json:"postContent"`
		PostID      string `json:"postId,omitempty"`
		AgentID     string `json:"agentId"`
	}{
		Type:        tweet.Type,
		PostContent: tweet.Data.PostContent,
		PostID:      tweet.Data.PostID, // Will be omitted from JSON if empty
		AgentID:     tweet.AgentID,
	}

	// Marshal the Eliza-specific payload
	elizaData, err := json.Marshal(elizaPayload)
	if err != nil {
		return fmt.Errorf("error marshaling Eliza payload: %v", err)
	}

	req, err := http.NewRequest("POST", "http://eliza:3000/approve/action", bytes.NewBuffer(elizaData))
	if err != nil {
		return fmt.Errorf("error creating request: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+os.Getenv("ELIZA_SECRET"))

	client := &http.Client{}
	elizaResp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("error sending tweet to Eliza: %v", err)
	}
	defer elizaResp.Body.Close()

	if elizaResp.StatusCode != 200 {
		return fmt.Errorf("error response from Eliza: %d", elizaResp.StatusCode)
	}

	var respBody struct {
		TweetId string `json:"tweetId"`
	}
	if err := json.NewDecoder(elizaResp.Body).Decode(&respBody); err != nil {
		return fmt.Errorf("error decoding Eliza response: %v", err)
	}

	_, err = s.db.Exec(`
		UPDATE actions 
		SET status = 'approved',
		    data = jsonb_set(
		        data,
		        '{postId}',
		        $1,
		        true
		    ),
		    updated_at = NOW()
		WHERE id = $2
	`, fmt.Sprintf(`"%s"`, respBody.TweetId), tweet.ID)
	if err != nil {
		return fmt.Errorf("error updating tweet status: %v", err)
	}

	err = s.analyticsService.AddMetricToCurrentHour(uuid.MustParse(tweet.AgentID), tweet.Client, analytics.OperationType(tweet.Type))
	if err != nil {
		return fmt.Errorf("error adding metric to current hour: %v", err)
	}

	return nil
}

func (s *AgentService) AddAction(tweetID string, req agent.CreateActionRequest) error {
	fmt.Printf("Adding action to tweet %s\n", tweetID)

	actionID := uuid.New()

	dataJSON, err := json.Marshal(req.Data)
	if err != nil {
		return fmt.Errorf("failed to marshal action data: %v", err)
	}

	query := `
        INSERT INTO actions (
            id, agent_id, type, status, client, data
        ) VALUES (
            $1, $2, $3, $4, $5, $6
        )
    `

	_, err = s.db.Exec(query,
		actionID,
		req.AgentID,
		req.Type,
		req.Status,
		req.Client,
		dataJSON, // Now passing JSON instead of struct
	)

	if err != nil {
		return fmt.Errorf("failed to create action document: %v", err)
	}

	err = s.analyticsService.AddMetricToCurrentHour(uuid.MustParse(req.AgentID), req.Client, analytics.OperationType(req.Type))
	if err != nil {
		return fmt.Errorf("error adding metric to current hour: %v", err)
	}

	return nil
}
