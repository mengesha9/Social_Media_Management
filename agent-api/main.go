package main

import (
	"log"
	"net/http"
	"os"

	"agentapi/api"
	"agentapi/api/action"
	"agentapi/api/agent"
	"agentapi/api/client"
	"agentapi/api/scrapper"
	stripeApi "agentapi/api/stripe"
	"agentapi/api/twitter_scraper"
	"agentapi/config"
	"agentapi/middleware"
	"agentapi/scheduler"
	service "agentapi/services"
	"agentapi/services/actions"
	"agentapi/services/agents"
	"agentapi/services/scraper"

	"github.com/gorilla/handlers"
	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
	"github.com/stripe/stripe-go/v81"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Printf("Warning: .env file not found: %v", err)
	}

	jwt := os.Getenv("SUPABASE_JWT_SECRET")
	if jwt == "" {
		log.Fatalf("SUPABASE_JWT_SECRET is not set")
	} else {
		log.Printf("SUPABASE_JWT_SECRET is set to %s", jwt)
	}

	eliza := os.Getenv("ELIZA_SECRET")
	if eliza == "" {
		log.Fatalf("ELIZA_SECRET is not set")
	} else {
		log.Printf("ELIZA_SECRET is set to %s", eliza)
	}

	scraperSecret := os.Getenv("SCRAPER_SECRET")
	if scraperSecret == "" {
		log.Fatalf("SCRAPER_SECRET is not set")
	} else {
		log.Printf("SCRAPER_SECRET is set to %s", scraperSecret)
	}

	stripeKey := os.Getenv("STRIPE_SK")
	hourlyMeterID := os.Getenv("STRIPE_HOURLY_METER")
	if stripeKey == "" {
		log.Fatalf("STRIPE_SK is not set")
	}

	elizaSecret := os.Getenv("ELIZA_SECRET")
	if elizaSecret == "" {
		log.Fatalf("ELIZA_SECRET is not set")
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
	if err != nil {
		log.Fatalf("Failed to initialize supabase service: %v", err)
	}
	scraperService := scraper.NewScraperService()
	client, err := client.NewClient()
	if err != nil {
		log.Fatalf("Failed to initialize client: %v", err)
	}
	actionsService := actions.NewActionsService(client)

	// Initialize and start the scheduler service
	schedulerService := scheduler.NewScheduler()
	schedulerService.Start()
	defer schedulerService.Stop()

	userAgentHandler := agent.NewUserAgentHandler(agentService, client)
	actionsHandler := action.NewActionsHandler(actionsService)
	scrapperHandler := scrapper.NewHandler()
	twitterScraperHandler := twitter_scraper.NewHandler(scraperService, client)
	stripeWebhookHandler := stripeApi.NewWebhookHandler()

	// ! New creation of handlers and services

	elizaService := service.NewElizaService(elizaSecret)
	elizaHandler := api.NewElizaHandler(elizaService, client)

	characterService := service.NewCharacterService(client, elizaService)
	characterHandler := api.NewCharacterHandler(characterService)

	// ! End new creation of handlers and services

	m := mux.NewRouter()

	// This is for all user facing routes supabase auth is required
	userAuth := m.PathPrefix("").Subrouter()
	userAuth.Use(middleware.AuthMiddleware)

	// eliza routes, this is just going to be checking a simple env var, bc these requests are all internal
	elizaAuth := m.PathPrefix("").Subrouter()
	elizaAuth.Use(middleware.ElizaAuthMiddleware)

	// scraper routes, this is just going to be checking a simple env var, bc these requests are all internal
	scraperAuth := m.PathPrefix("").Subrouter()
	scraperAuth.Use(middleware.ScraperAuthMiddleware)

	m.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	}).Methods("GET")

	// enigma means character creation stuff
	// sigma is eliza stuff
	// delta is internal character optimization and modifictaion

	// starting all new ig fml
	// ! start new routes
	userAuth.HandleFunc("/enigma/create", characterHandler.CreateCharacter).Methods("POST")

	userAuth.HandleFunc("/sigma/status", elizaHandler.GetAgentStatus).Methods("GET")

	userAuth.HandleFunc("/sigma/start/{id}", elizaHandler.StartAgent).Methods("POST")
	userAuth.HandleFunc("/sigma/stop/{id}", elizaHandler.StopAgent).Methods("POST")

	userAuth.HandleFunc("/sigma/approve/{id}", elizaHandler.ApproveAction).Methods("POST")

	userAuth.HandleFunc("/sigma/create", elizaHandler.CreateAgent).Methods("POST")
	userAuth.HandleFunc("/sigma/delete/{id}", elizaHandler.DeleteAgent).Methods("DELETE")

	// ! end new routes
	// Protected routes
	userAuth.HandleFunc("/user/agents/status", userAgentHandler.GetUserAgentStatus).Methods("GET")

	// agent start/stop routes
	userAuth.HandleFunc("/user/agent/{id}/start", userAgentHandler.StartUserAgent).Methods("POST")
	userAuth.HandleFunc("/user/agent/{id}/stop", userAgentHandler.StopUserAgent).Methods("POST")

	// New action routes
	elizaAuth.HandleFunc("/actions/register", actionsHandler.RegisterAction).Methods("POST")
	userAuth.HandleFunc("/actions/{id}/approve", actionsHandler.ApprovePendingAction).Methods("POST")
	userAuth.HandleFunc("/actions/{id}/cancel", actionsHandler.CancelPendingAction).Methods("POST")
	// hit when an action is created without need for approval

	// Add scrapper endpoint
	userAuth.HandleFunc("/scrapper/start", scrapperHandler.HandleStart).Methods("POST")

	// create analytics job
	userAuth.HandleFunc("/analytics/submit-raw-job", twitterScraperHandler.SubmitRawAnalyticsJob).Methods("POST")

	// Twitter scraper routes
	userAuth.HandleFunc("/twitter-scraper/jobs", twitterScraperHandler.SubmitScrapingJob).Methods("POST")
	userAuth.HandleFunc("/twitter-scraper/jobs/{jobId}", twitterScraperHandler.GetJobStatus).Methods("GET")
	userAuth.HandleFunc("/twitter-scraper/jobs/{jobId}/results", twitterScraperHandler.GetJobResults).Methods("GET")
	userAuth.HandleFunc("/twitter-scraper/jobs/{jobId}", twitterScraperHandler.CancelJob).Methods("DELETE")

	// this is the callback for the agent analytics job, it updates the timeseries data, and then updates the agents top tweets
	scraperAuth.HandleFunc("/twitter-scraper/agent/analytics/{agentId}/update-table", twitterScraperHandler.UpdateAnalyticsTable).Methods("POST")

	// Stripe webhook route - this should NOT be protected as it's called by Stripe
	// if some hacker gets past the built in stripe protection, were fucked anyways
	// not fully removing yet incase we need to rollback, just commenting out for now
	m.HandleFunc("/stripe/webhook", stripeWebhookHandler.HandleWebhook).Methods("POST")

	log.Println("Starting agent API server on :8080...")

	headersOk := handlers.AllowedHeaders([]string{
		"X-Agent-ID",
		"content-type",
		"authorization",
		"Authorization",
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
		"http://localhost:3002",
		"http://localhost:3005",
		"http://localhost:8080",
		"http://localhost:8081",
		"http://eliza:3000",
		"http://eliza-v2:3000",
		"http://manager:8080",
		"http://scrapper:5053",
		"https://preview.heysquib.com",
		"https://squib-git-dev-setup-squib.vercel.app",
		"https://api.heysquib.com",
		"https://squib-git-env-config-squib.vercel.app", // Add the specific Vercel URL
		"https://squib-git-main-squib.vercel.app",       // For main deployment
		"https://dev.heysquib.com",
		"https://heysquib.com",
		"https://app.heysquib.com",
		"https://preview.heysquib.com",
		"https://*.vercel.app", // Allow all Vercel preview deployments
	})
	methodsOk := handlers.AllowedMethods([]string{"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"})
	credentialsOk := handlers.AllowCredentials()
	exposedHeadersOk := handlers.ExposedHeaders([]string{"Content-Length", "Content-Type"})
	maxAgeOk := handlers.MaxAge(86400) // 24 hours

	// go func() {
	// 	log.Println("Starting health check for agent runner...")
	// 	maxRetries := 30
	// 	retryCount := 0

	// 	for {
	// 		if retryCount >= maxRetries {
	// 			log.Printf("Failed to connect to agent runner after %d attempts. Continuing anyway...", maxRetries)
	// 			return
	// 		}

	// 		r, err := http.Get("http://eliza:3000/")
	// 		if err != nil {
	// 			log.Printf("Agent runner not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
	// 			retryCount++
	// 			time.Sleep(10 * time.Second)
	// 			continue
	// 		}

	// 		if r.StatusCode == 200 {
	// 			log.Println("Agent runner is healthy!")
	// 			return
	// 		}

	// 		log.Printf("Agent runner returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
	// 		retryCount++
	// 		time.Sleep(10 * time.Second)
	// 	}
	// }()
	// go func() {
	// 	log.Println("Starting health check for eliza-v2...")
	// 	maxRetries := 30
	// 	retryCount := 0

	// 	for {
	// 		if retryCount >= maxRetries {
	// 			log.Printf("Failed to connect to eliza-v2 after %d attempts. Continuing anyway...", maxRetries)
	// 			return
	// 		}

	// 		r, err := http.Get("http://eliza-v2:3000/")
	// 		if err != nil {
	// 			log.Printf("Eliza-v2 not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
	// 			retryCount++
	// 			time.Sleep(10 * time.Second)
	// 			continue
	// 		}

	// 		if r.StatusCode == 200 {
	// 			log.Println("Eliza-v2 is healthy!")
	// 			return
	// 		}

	// 		log.Printf("Eliza-v2 returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
	// 		retryCount++
	// 		time.Sleep(10 * time.Second)
	// 	}
	// }()
	// go func() {
	// 	log.Println("Starting health check for express API...")
	// 	maxRetries := 30
	// 	retryCount := 0

	// 	for {
	// 		if retryCount >= maxRetries {
	// 			log.Printf("Failed to connect to express API after %d attempts. Continuing anyway...", maxRetries)
	// 			return
	// 		}

	// 		r, err := http.Get("http://express-api:8081/health")
	// 		if err != nil {
	// 			log.Printf("Express API not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
	// 			retryCount++
	// 			time.Sleep(10 * time.Second)
	// 			continue
	// 		}

	// 		if r.StatusCode == 200 {
	// 			log.Println("Express API is healthy!")
	// 			return
	// 		}

	// 		log.Printf("Express API returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
	// 		retryCount++
	// 		time.Sleep(10 * time.Second)
	// 	}
	// }()

	log.Printf("Starting HTTP server on :8080")
	err = http.ListenAndServe(":8080", handlers.CORS(
		originsOk,
		headersOk,
		methodsOk,
		credentialsOk,
		exposedHeadersOk,
		maxAgeOk)(m))
	if err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
