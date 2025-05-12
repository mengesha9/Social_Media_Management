package agents

import (
	"agentapi/api/client"
	"agentapi/services/scraper"
	"context"
	"log"
	"time"
)

const (
	AdditionalAgentPriceID = "price_1R1hQsFfI2kt71w5I2uZjimh"
)

type SchedulerService struct {
	agentService   AgentService
	scraperService *scraper.ScraperService
	client         *client.Client
	stopChan       chan struct{}
}

func NewSchedulerService(agentService AgentService, scraperService *scraper.ScraperService, client *client.Client) *SchedulerService {
	return &SchedulerService{
		agentService:   agentService,
		scraperService: scraperService,
		client:         client,
		stopChan:       make(chan struct{}),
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
	agentUsernames, err := s.client.GetAllAgentUsernames(context.Background())
	if err != nil {
		log.Printf("Error getting all agent usernames: %v", err)
		return
	}

	for _, agent := range *agentUsernames {
		if !runningAgents[agent.Id.String()] {
			continue
		}

		// Submit analytics job for this agent
		_, err := s.scraperService.SubmitRawAnalyticsJob(scraper.RawAnalyticsJob{
			AgentID:   agent.Id.String(),
			Username:  *agent.Username,
			TimeRange: "30d",
		})
		if err != nil {
			log.Printf("Error submitting analytics job for agent %s: %v", agent.Id.String(), err)
			continue
		}

		log.Printf("Successfully submitted analytics job for agent %s (username: %s)", agent.Id.String(), *agent.Username)
	}

}
