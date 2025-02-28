package analytics

import (
	"agentapi/services/scraper"
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/google/uuid"
)

type AnalyticsService struct {
	db *sql.DB
}

type OperationType string

const (
	OperationPost   OperationType = "post"
	OperationReply  OperationType = "reply"
	OperationRepost OperationType = "repost"
	OperationLike   OperationType = "like"
)

func NewAnalyticsService(db *sql.DB) *AnalyticsService {
	return &AnalyticsService{db: db}
}

func (s *AnalyticsService) AddMetricToCurrentHour(agentId uuid.UUID, client string, operationType OperationType) error {
	// Get the start of the current hour
	now := time.Now().UTC()
	currentHour := time.Date(now.Year(), now.Month(), now.Day(), now.Hour(), 0, 0, 0, time.UTC)

	// Construct the column name based on operation type
	columnName := fmt.Sprintf("%ss_sent_count", operationType)

	// SQL query to upsert metrics for the current hour
	query := fmt.Sprintf(`
		INSERT INTO agent_metrics (time, agent_id, client, %[1]s)
		VALUES ($1, $2, $3, 1)
		ON CONFLICT (time, agent_id, client) 
		DO UPDATE SET %[1]s = agent_metrics.%[1]s + 1
		WHERE agent_metrics.time = $1 
		AND agent_metrics.agent_id = $2 
		AND agent_metrics.client = $3
	`, columnName)

	_, err := s.db.Exec(query, currentHour, agentId, client)
	if err != nil {
		return fmt.Errorf("failed to update metrics: %v", err)
	}

	return nil
}

func (s *AnalyticsService) UpdateEngagementMetrics(ctx context.Context, agentID string, data scraper.RawAnalyticsResult) error {
	// here, we need to update the engagement metrics for the agent. This happens on the agent_metrics table
	// the columns to update are likes_received_count, replies_received_count, reposts_received_count

	// first, lets sum the data, so we need to iterate over the data and sum the values
	likesReceivedCount := 0
	repliesReceivedCount := 0
	repostsReceivedCount := 0

	for _, tweet := range data.Data {
		likesReceivedCount += tweet.Likes
		repliesReceivedCount += tweet.ReplyCount
		repostsReceivedCount += tweet.RetweetCount
	}

	// now, we need to update the agent_metrics table
	// Get the start of the current hour
	now := time.Now().UTC()
	currentHour := time.Date(now.Year(), now.Month(), now.Day(), now.Hour(), 0, 0, 0, time.UTC)

	query := `
	INSERT INTO agent_metrics (time, agent_id, client, likes_received_count, replies_received_count, reposts_received_count)
	VALUES ($1, $2, 'twitter', $3, $4, $5)
	ON CONFLICT (time, agent_id, client) 
	DO UPDATE SET 
		likes_received_count = $3,
		replies_received_count = $4,
		reposts_received_count = $5
	WHERE agent_metrics.time = $1
	AND agent_metrics.agent_id = $2
	AND agent_metrics.client = 'twitter'
`

	_, err := s.db.Exec(query, currentHour, agentID, likesReceivedCount, repliesReceivedCount, repostsReceivedCount)
	if err != nil {
		return fmt.Errorf("failed to update metrics: %v", err)
	}

	return nil
}
