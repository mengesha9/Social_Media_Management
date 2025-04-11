package agents

import (
	"agentapi/models"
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
			s.shutdownOrStartAgents()
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-s.stopChan:
			return
		}
	}
}

// for hourly users, if it is 5pm, stop all agents
// if it is 9am and their agent was stopped at 5pm the day before, start the agent
func (s *SchedulerService) shutdownOrStartAgents() {
	// Get all running agents
	runningAgents, err := s.agentService.GetAgentStatus([]string{})
	if err != nil {
		log.Printf("Error getting running agents: %v", err)
		return
	}

	// get all agents on platform
	agents, err := s.supabaseService.GetAllAgentsForScheduler(context.Background())
	if err != nil {
		log.Printf("Error getting all agents: %v", err)
		return
	}

	for _, agent := range agents {
		isRunning := runningAgents[agent.AgentID]
		// Get the agent details to find the user

		agentUUID, err := uuid.Parse(agent.AgentID)
		if err != nil {
			log.Printf("Error parsing agent ID %s: %v", agent.AgentID, err)
			continue
		}

		// skip for free and monthly users
		if agent.Plan == "free" || agent.Plan == "monthly" {
			continue
		}

		loc, err := time.LoadLocation(agent.Timezone)
		if err != nil {
			log.Printf("Error loading timezone for %s: %v", agent.AgentID, err)
			continue
		}
		userHour := time.Now().In(loc).Hour()

		if agent.Plan == "hourly" && !isRunning {
			// check if the agent was shutdown the day before
			var shutdownTime time.Time
			err = s.db.QueryRow(`
				SELECT shutdown_time FROM agent_shutdown_events
				WHERE agent_id = $1
			`, agent.AgentID).Scan(&shutdownTime)
			if err != nil {
				if err == sql.ErrNoRows {
					continue
				}
				log.Printf("Error getting agent shutdown event: %v", err)
				continue
			}

			// since we have a row, we should start the agent if the time is 9am
			if userHour >= 9 {
				log.Printf("Starting agent %s that was shutdown the day before", agent.AgentID)
				agentsData, err := s.supabaseService.GetAgents(context.Background(), []string{agent.AgentID}, nil)
				if err != nil {
					log.Printf("Error getting agent details for %s: %v", agent.AgentID, err)
					continue
				}
				agentData := agentsData[0]
				directAgentData := models.DirectAgentData{
					Adjectives:      agentData.Adjectives,
					Bio:             agentData.Bio,
					Clients:         agentData.Clients,
					Knowledge:       agentData.Knowledge,
					TwitterAccounts: agentData.TwitterAccounts,
					Lore:            agentData.Lore,
					MessageExamples: [][]models.MessageExample{agentData.MessageExamples},
					ModelProvider:   agentData.ModelProvider,
					Name:            agentData.Name,
					Plugins:         agentData.Plugins,
					PostExamples:    agentData.PostExamples,
					Settings:        agentData.Settings,
					Style:           agentData.Style,
					System:          agentData.System,
					Topics:          agentData.Topics,
					Websites:        agentData.Websites,
				}
				err = s.agentService.StartAgent(agentUUID, directAgentData, agent.UserID)
				if err != nil {
					log.Printf("Error starting agent: %v", err)
				}
				// now delete the shutdown event from the db
				_, err = s.db.Exec(`
					DELETE FROM agent_shutdown_events
					WHERE agent_id = $1
				`, agent.AgentID)
				if err != nil {
					log.Printf("Error deleting agent shutdown event: %v", err)
				}
			}
		}

		if agent.Plan == "hourly" && isRunning {
			// use the users timezone to check if it is 5pm or past 5pm

			agentID, err := uuid.Parse(agent.AgentID)
			if err != nil {
				log.Printf("Error parsing agent ID %s: %v", agent.AgentID, err)
				continue
			}

			if userHour >= 17 {
				log.Printf("Stopping agent %s because it is past 5pm", agent.AgentID)
				// stop the agent, its past 5pm
				s.agentService.StopAgent(agentID)
				// now lets save that we shut down the agent to db
				_, err = s.db.Exec(`
					INSERT INTO agent_shutdown_events (agent_id, user_id, shutdown_time)
					VALUES ($1, $2, $3)
				`, agentID, agent.UserID, time.Now())
				if err != nil {
					log.Printf("Error inserting agent shutdown event: %v", err)
				}
			}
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
