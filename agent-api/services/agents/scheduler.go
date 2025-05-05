package agents

import (
	"agentapi/services/scraper"
	"agentapi/services/supabase"
	"database/sql"
	"log"
	"time"
)

const (
	AdditionalAgentPriceID = "price_1R1hQsFfI2kt71w5I2uZjimh"
)

type SchedulerService struct {
	db              *sql.DB
	agentService    AgentService
	supabaseService *supabase.AgentService
	stopChan        chan struct{}
}

func NewSchedulerService(db *sql.DB, agentService AgentService, supabaseService *supabase.AgentService) *SchedulerService {
	return &SchedulerService{
		db:              db,
		agentService:    agentService,
		supabaseService: supabaseService,
		stopChan:        make(chan struct{}),
	}
}

func (s *SchedulerService) Start() {
	go s.runScheduler()
}

func (s *SchedulerService) Stop() {
	close(s.stopChan)
}

func (s *SchedulerService) runScheduler() {
	ticker := time.NewTicker(5 * time.Minute)
	analyticsTicker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()
	defer analyticsTicker.Stop()

	for {
		select {
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-s.stopChan:
			return
		}
	}
}

// collectHourlyAnalytics gathers analytics for all running agents (every 1 hour b/c expensive)
func (s *SchedulerService) collectHourlyAnalytics() {
	// Get all running agents
	runningAgents, err := s.agentService.GetAgentStatus([]string{})
	if err != nil {
		log.Printf("Error getting running agents: %v", err)
		return
	}

	log.Printf("Running hourly analytics collection for all agents: %v", runningAgents)

	// Get all agents with their Twitter usernames
	rows, err := s.db.Query(`
		SELECT a.id, aa.twitter->>'username' as username
		FROM agent_data a
		JOIN agent_auth aa ON a.id = aa.agent_id
		WHERE aa.twitter IS NOT NULL
		AND aa.twitter->>'username' IS NOT NULL
	`)
	if err != nil {
		log.Printf("Error querying agents for analytics: %v", err)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var agentID string
		var username string
		if err := rows.Scan(&agentID, &username); err != nil {
			log.Printf("Error scanning agent data: %v", err)
			continue
		}

		// Only submit analytics for running agents
		if !runningAgents[agentID] {
			continue
		}

		// Submit analytics job for this agent
		_, err := s.supabaseService.SubmitRawAnalyticsJob(scraper.RawAnalyticsJob{
			AgentID:   agentID,
			Username:  username,
			TimeRange: "30d",
		})
		if err != nil {
			log.Printf("Error submitting analytics job for agent %s: %v", agentID, err)
			continue
		}

		log.Printf("Successfully submitted analytics job for agent %s (username: %s)", agentID, username)
	}

	if err := rows.Err(); err != nil {
		log.Printf("Error iterating over rows: %v", err)
	}
}
