package agents

import (
	"agentapi/services/scraper"
	"agentapi/services/supabase"
	"context"
	"database/sql"
	"log"
	"time"

	"github.com/google/uuid"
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
		case <-ticker.C:
			s.checkAndShutdownAgents()
			s.checkSubscriptionValidity()
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-s.stopChan:
			return
		}
	}
}

func (s *SchedulerService) checkAndShutdownAgents() {
	now := time.Now().Local()
	hour := now.Hour()

	// Only run the check near 5 PM (e.g., between 4:55 PM and 5:05 PM)
	if hour != 16 || now.Minute() < 55 {
		return
	}

	// Get all running agents
	runningAgents, err := s.agentService.GetAgentStatus([]string{})
	if err != nil {
		log.Printf("Error getting running agents: %v", err)
		return
	}

	for agentID, isRunning := range runningAgents {
		if !isRunning {
			continue
		}

		// Get the agent details to find the user
		agent, err := s.supabaseService.GetAgent(context.Background(), agentID)
		if err != nil {
			log.Printf("Error getting agent details for %s: %v", agentID, err)
			continue
		}

		// Check if the user is on hourly plan
		userPlan, err := s.supabaseService.GetUserPlan(context.Background(), agent.UserID)
		if err != nil {
			log.Printf("Error getting user plan for agent %s: %v", agentID, err)
			continue
		}

		if userPlan == "hourly" {
			// Stop the agent
			uid, err := uuid.Parse(agentID)
			if err != nil {
				log.Printf("Error parsing agent ID %s: %v", agentID, err)
				continue
			}

			if err := s.agentService.StopAgent(uid); err != nil {
				log.Printf("Error stopping agent %s: %v", agentID, err)
				continue
			}

			log.Printf("Successfully stopped hourly agent %s at end of business hours", agentID)
		}
	}
}

// checkSubscriptionValidity checks all running agents to ensure their users have valid subscriptions
func (s *SchedulerService) checkSubscriptionValidity() {
	now := time.Now().Local()
	minute := now.Minute()

	// Only run at the start of each hour
	if minute != 0 {
		return
	}

	log.Printf("Running subscription validity check for all agents")

	// Get all running agents
	runningAgents, err := s.agentService.GetAgentStatus([]string{})
	if err != nil {
		log.Printf("Error getting running agents: %v", err)
		return
	}

	for agentID, isRunning := range runningAgents {
		if !isRunning {
			continue
		}

		// Get the agent details to find the user
		agent, err := s.supabaseService.GetAgent(context.Background(), agentID)
		if err != nil {
			log.Printf("Error getting agent details for %s: %v", agentID, err)
			continue
		}

		// Check if the user's subscription is still valid
		userPlan, err := s.supabaseService.GetUserPlan(context.Background(), agent.UserID)
		if err != nil {
			log.Printf("Error getting user plan for agent %s: %v", agentID, err)
			continue
		}

		// If the user is on a free plan or their subscription is invalid, stop their agent
		if userPlan == "free" {
			uid, err := uuid.Parse(agentID)
			if err != nil {
				log.Printf("Error parsing agent ID %s: %v", agentID, err)
				continue
			}

			if err := s.agentService.StopAgent(uid); err != nil {
				log.Printf("Error stopping agent %s: %v", agentID, err)
				continue
			}

			log.Printf("Stopped agent %s due to invalid subscription for user %s", agentID, agent.UserID)
		}
	}
}

// collectHourlyAnalytics gathers analytics for all running agents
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

		log.Printf("Submitting analytics job for agent %s (username: %s)", agentID, username)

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
