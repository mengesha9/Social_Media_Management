package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"agentapi/api/agent"
	"agentapi/api/scrapper"
	stripeApi "agentapi/api/stripe"
	"agentapi/api/tweets"
	"agentapi/api/twitter_scraper"
	"agentapi/config"
	"agentapi/services/agents"
	"agentapi/services/analytics"
	"agentapi/services/scraper"
	stripeService "agentapi/services/stripe"
	"agentapi/services/supabase"
	tweetsService "agentapi/services/tweets"

	"github.com/gorilla/handlers"
	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
	"github.com/stripe/stripe-go/v81"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Printf("Warning: .env file not found: %v", err)
	}

	stripeKey := os.Getenv("STRIPE_SK")
	hourlyMeterID := os.Getenv("STRIPE_HOURLY_METER")
	if stripeKey == "" {
		log.Fatalf("STRIPE_SK is not set")
	}

	// Initialize Stripe client
	stripe.Key = stripeKey

	db, err := config.InitializeDatabase()
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer db.Close()

	// Initialize services
	agentService := agents.NewAgentService(db, stripeKey, hourlyMeterID)
	supabaseService := supabase.NewAgentService(db)
	scraperService := scraper.NewScraperService()
	analyticsService := analytics.NewAnalyticsService(db)
	tweetsService := tweetsService.NewAgentService(db, analyticsService)
	stripeService := stripeService.NewStripeService(db)

	// Initialize and start the scheduler service
	schedulerService := agents.NewSchedulerService(db, agentService, supabaseService)
	schedulerService.Start()
	defer schedulerService.Stop()

	// Initialize handlers
	userAgentHandler := agent.NewUserAgentHandler(agentService, tweetsService, supabaseService)
	tweetsHandler := tweets.NewTweetsHandler(tweetsService)
	scrapperHandler := scrapper.NewHandler()
	twitterScraperHandler := twitter_scraper.NewHandler(scraperService, analyticsService)
	stripeWebhookHandler := stripeApi.NewWebhookHandler(stripeService)

	m := mux.NewRouter()

	// User agent routes
	m.HandleFunc("/user/agent/create", userAgentHandler.CreateUserAgent).Methods("POST")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.GetUserAgent).Methods("GET")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.DeleteUserAgent).Methods("DELETE")
	m.HandleFunc("/user/agents", userAgentHandler.ListUserAgents).Methods("GET")
	// for starting and stopping agent (server is source of truth, client just reports response)
	m.HandleFunc("/user/agent/{id}/toggle", userAgentHandler.ToggleUserAgentStatus).Methods("POST")
	m.HandleFunc("/user/agent/{id}/stop", userAgentHandler.StopUserAgent).Methods("POST")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.UpdateOrStartUserAgent).Methods("POST")
	m.HandleFunc("/user/agents/status", userAgentHandler.GetUserAgentStatus).Methods("GET")

	// Tweet routes
	m.HandleFunc("/tweets/pending", tweetsHandler.CreatePendingTweet).Methods("POST")
	m.HandleFunc("/tweets/pending/{id}/approve", tweetsHandler.ApprovePendingTweet).Methods("POST")
	m.HandleFunc("/tweets/action", tweetsHandler.AddAction).Methods("POST")

	// Template routes
	m.HandleFunc("/user/templates", userAgentHandler.ListTemplates).Methods("GET")

	// Add scrapper endpoint
	m.HandleFunc("/scrapper/start", scrapperHandler.HandleStart).Methods("POST")

	// Twitter scraper routes
	m.HandleFunc("/twitter-scraper/jobs", twitterScraperHandler.SubmitScrapingJob).Methods("POST")
	m.HandleFunc("/twitter-scraper/jobs/{jobId}", twitterScraperHandler.GetJobStatus).Methods("GET")
	m.HandleFunc("/twitter-scraper/jobs/{jobId}/results", twitterScraperHandler.GetJobResults).Methods("GET")
	m.HandleFunc("/twitter-scraper/jobs/{jobId}", twitterScraperHandler.CancelJob).Methods("DELETE")

	// Twitter analytics routes
	m.HandleFunc("/twitter-scraper/analytics", twitterScraperHandler.SubmitAnalyticsJob).Methods("POST")
	m.HandleFunc("/twitter-scraper/analytics/{jobId}", twitterScraperHandler.GetAnalyticsStatus).Methods("GET")
	m.HandleFunc("/twitter-scraper/analytics/{jobId}/results", twitterScraperHandler.GetAnalyticsResults).Methods("GET")
	m.HandleFunc("/twitter-scraper/analytics/{jobId}", twitterScraperHandler.CancelAnalyticsJob).Methods("DELETE")

	// Submits a special type of job, when its done, it sends the data to update-table
	// this should be called hourly for all agents
	m.HandleFunc("/twitter-scraper/agent/analytics/{agentId}", twitterScraperHandler.SubmitAgentAnalyticsJob).Methods("POST")
	m.HandleFunc("/twitter-scraper/agent/analytics/{agentId}/update-table", twitterScraperHandler.UpdateAnalyticsTable).Methods("POST")

	// Stripe webhook route
	m.HandleFunc("/stripe/webhook", stripeWebhookHandler.HandleWebhook).Methods("POST")

	log.Println("Starting agent API server on :8080...")

	headersOk := handlers.AllowedHeaders([]string{
		"X-User-ID",
		"X-Agent-ID",
		"content-type",
		"authorization",
		"accept",
		"origin",
		"Stripe-Signature",
		"access-control-request-method",
		"access-control-request-headers",
	})
	originsOk := handlers.AllowedOrigins([]string{
		"http://agents.localhost.com:3000",
		"http://agents.localhost.com:8080",
		"http://localhost:3000",
		"http://localhost:3001",
		"http://localhost:8080",
		"http://localhost:8081",
		"http://eliza:3000",
		"http://manager:8080",
		"http://scrapper:5053",
	})
	methodsOk := handlers.AllowedMethods([]string{"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"})
	credentialsOk := handlers.AllowCredentials()

	go func() {
		log.Println("Starting health check for agent runner...")
		maxRetries := 30
		retryCount := 0

		for {
			if retryCount >= maxRetries {
				log.Printf("Failed to connect to agent runner after %d attempts. Continuing anyway...", maxRetries)
				return
			}

			r, err := http.Get("http://eliza:3000/")
			if err != nil {
				log.Printf("Agent runner not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
				retryCount++
				time.Sleep(10 * time.Second)
				continue
			}

			if r.StatusCode == 200 {
				log.Println("Agent runner is healthy!")
				return
			}

			log.Printf("Agent runner returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
			retryCount++
			time.Sleep(10 * time.Second)
		}
	}()

	log.Printf("Starting HTTP server on :8080")
	err = http.ListenAndServe(":8080", handlers.CORS(originsOk, headersOk, methodsOk, credentialsOk)(m))
	if err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
