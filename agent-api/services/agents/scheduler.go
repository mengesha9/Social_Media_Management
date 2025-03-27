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
	cleanupTicker := time.NewTicker(6 * time.Hour)
	analyticsTicker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()
	defer cleanupTicker.Stop()
	defer analyticsTicker.Stop()

	// Run cleanup immediately on start
	s.cleanupExpiredSubscriptions()

	for {
		select {
		case <-ticker.C:
			s.checkAndShutdownAgents()
			s.checkSubscriptionValidity()
		case <-cleanupTicker.C:
			s.cleanupExpiredSubscriptions()
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-s.stopChan:
			return
		}
	}
}

// cleanupExpiredSubscriptions checks for canceled subscriptions that have expired
// and updates the user's plan and agent limit accordingly
func (s *SchedulerService) cleanupExpiredSubscriptions() {
	log.Printf("Running cleanup of expired subscriptions")

	// Get all expired subscriptions
	rows, err := s.db.Query(`
		SELECT s.user_id, s.subscription_id, s.price_id
		FROM subscriptions s 
		WHERE s.canceled_at IS NOT NULL 
		AND s.end_at < NOW()
	`)
	if err != nil {
		log.Printf("Error querying expired subscriptions: %v", err)
		return
	}
	defer rows.Close()

	// Map to track users who need plan updates
	usersToUpdate := make(map[uuid.UUID]bool)

	for rows.Next() {
		var userID uuid.UUID
		var subscriptionID, priceID string
		if err := rows.Scan(&userID, &subscriptionID, &priceID); err != nil {
			log.Printf("Error scanning subscription data: %v", err)
			continue
		}

		// Start a transaction for each subscription
		tx, err := s.db.Begin()
		if err != nil {
			log.Printf("Error starting transaction for subscription %s: %v", subscriptionID, err)
			continue
		}

		if priceID == AdditionalAgentPriceID {
			// Handle additional agent subscription
			_, err = tx.Exec(`
				UPDATE users 
				SET agent_limit = agent_limit - 1 
				WHERE id = $1 AND agent_limit > 1
			`, userID)
			if err != nil {
				tx.Rollback()
				log.Printf("Error updating agent limit for user %s: %v", userID, err)
				continue
			}
		} else {
			// Mark this user for plan update if it's a main subscription
			usersToUpdate[userID] = true
		}

		// Delete the expired subscription
		_, err = tx.Exec(`
			DELETE FROM subscriptions 
			WHERE subscription_id = $1
		`, subscriptionID)
		if err != nil {
			tx.Rollback()
			log.Printf("Error deleting subscription %s: %v", subscriptionID, err)
			continue
		}

		if err := tx.Commit(); err != nil {
			log.Printf("Error committing transaction for subscription %s: %v", subscriptionID, err)
			continue
		}

		log.Printf("Successfully cleaned up expired subscription %s for user %s", subscriptionID, userID)
	}

	// Update plans for users who lost their main subscription
	for userID := range usersToUpdate {
		// Check if user still has any active main subscriptions
		var hasActiveSubscription bool
		err := s.db.QueryRow(`
			SELECT EXISTS (
				SELECT 1 
				FROM subscriptions s
				WHERE s.user_id = $1 
				AND s.canceled_at IS NULL
				AND s.price_id != $2
			)
		`, userID, AdditionalAgentPriceID).Scan(&hasActiveSubscription)

		if err != nil {
			log.Printf("Error checking active subscriptions for user %s: %v", userID, err)
			continue
		}

		if !hasActiveSubscription {
			// No active main subscription, reset to free plan
			_, err = s.db.Exec(`
				UPDATE users 
				SET plan = 'free', 
					agent_limit = 1, 
					stripe_subscription_id = NULL 
				WHERE id = $1
			`, userID)
			if err != nil {
				log.Printf("Error updating user %s to free plan: %v", userID, err)
				continue
			}
			log.Printf("Reset user %s to free plan", userID)
		}
	}

	if err := rows.Err(); err != nil {
		log.Printf("Error iterating over rows: %v", err)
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
