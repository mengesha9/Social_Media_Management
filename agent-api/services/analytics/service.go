package analytics

import (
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
	var columnName string
	if operationType == OperationReply {
		columnName = "replies_sent_count"
	} else {
		columnName = fmt.Sprintf("%ss_sent_count", operationType)
	}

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
