package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"agentapi/api"
	"agentapi/middleware"
	"agentapi/scheduler"
	service "agentapi/services"

	"github.com/gorilla/handlers"
	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
)

// dom is gay
func main() {
	if err := godotenv.Load("../.env"); err != nil {
		log.Printf("Warning: .env file not found in ../: %v", err)
	}

	jwt := os.Getenv("SUPABASE_JWT_SECRET")
	if jwt == "" {
		log.Fatalf("SUPABASE_JWT_SECRET is not set")
	}

	expressApiUrl := os.Getenv("EXPRESS_API_URL")
	if expressApiUrl == "" {
		log.Fatalf("EXPRESS_API_URL is not set")
	}

	sigmaApiUrl := os.Getenv("SIGMA_URL")
	if sigmaApiUrl == "" {
		log.Fatalf("SIGMA_URL is not set")
	}

	sigmaSecret := os.Getenv("SIGMA_SECRET")
	if sigmaSecret == "" {
		log.Fatalf("SIGMA_SECRET is not set")
	}

	expressSecret := os.Getenv("EXPRESS_SECRET")
	if expressSecret == "" {
		log.Fatalf("EXPRESS_SECRET is not set")
	}

	// Initialize and start the scheduler service
	schedulerService := scheduler.NewScheduler(expressApiUrl, expressSecret)
	schedulerService.Start()
	defer schedulerService.Stop()

	// ! New creation of handlers and services

	adminHandler := api.CreateAdminHandler(sigmaApiUrl)

	elizaService := service.NewElizaService(sigmaSecret, sigmaApiUrl, expressApiUrl, expressSecret)
	elizaHandler := api.NewElizaHandler(elizaService)

	characterService := service.NewCharacterService(elizaService, expressApiUrl, expressSecret, sigmaApiUrl, sigmaSecret)
	characterHandler := api.NewCharacterHandler(characterService)

	authService := service.NewAuthService(expressApiUrl, expressSecret)
	authHandler := api.NewAuthHandler(authService)

	stripeHandler := api.NewStripeHandler(expressSecret, expressApiUrl)

	crmHandler := api.NewCRMHandler(expressApiUrl, expressSecret)

	calHandler := api.NewCalHandler()

	reportsHandler := api.NewReportsHandler(expressApiUrl, expressSecret)

	brandAuditHandler := api.NewBrandAuditHandler(sigmaApiUrl, sigmaSecret)
	slackHandler := api.NewSlackHandler(expressApiUrl, expressSecret)

	imageHandler := api.NewImageHandler(expressApiUrl, expressSecret)

	toneService := service.NewToneService(sigmaSecret, sigmaApiUrl)
	toneHandler := api.NewToneHandler(toneService)

	// ! End new creation of handlers and services

	m := mux.NewRouter()

	// This is for all user facing routes supabase auth is required
	userAuth := m.PathPrefix("").Subrouter()
	userAuth.Use(middleware.AuthMiddleware)

	adminAuth := m.PathPrefix("").Subrouter()
	adminAuth.Use(middleware.AdminAuthMiddleware)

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

	// sigma is eliza stuff

	adminAuth.HandleFunc("/admin/agent-status", adminHandler.GetAgentStatus).Methods("GET")
	adminAuth.HandleFunc("/admin/start-agent/{id}", adminHandler.StartAgent).Methods("POST")
	adminAuth.HandleFunc("/admin/stop-agent/{id}", adminHandler.StopAgent).Methods("POST")

	userAuth.HandleFunc("/sigma/create-post", elizaHandler.CreatePost).Methods("POST")
	userAuth.HandleFunc("/sigma/generate-reply-variations", elizaHandler.GenerateReplyVariations).Methods("POST")
	userAuth.HandleFunc("/sigma/generate-quote-variations", elizaHandler.GenerateQuoteVariations).Methods("POST")

	userAuth.HandleFunc("/delta/generate-image-summary", characterHandler.GenerateImageSummary).Methods("POST")
	userAuth.HandleFunc("/delta/generate-document-summary", characterHandler.GenerateDocumentSummary).Methods("POST")

	userAuth.HandleFunc("/images/generate", imageHandler.GenerateImage).Methods("POST")

	// Onboarding post generation routes (go to Sigma Engine) - user-facing endpoints
	elizaAuth.HandleFunc("/sigma/onboarding/generate-posts", elizaHandler.GenerateOnboardingPosts).Methods("POST")
	elizaAuth.HandleFunc("/sigma/onboarding/generate-replies", elizaHandler.GenerateOnboardingReplies).Methods("POST")

	// LinkedIn scraping route (internal service call)
	elizaAuth.HandleFunc("/sigma/scrape/linkedin/start", elizaHandler.StartLinkedInScraping).Methods("POST")

	userAuth.HandleFunc("/sigma/onboarding/process-feedback", elizaHandler.ProcessOnboardingFeedback).Methods("POST")

	userAuth.HandleFunc("/delta/create", characterHandler.CreateCharacter).Methods("POST")
	userAuth.HandleFunc("/delta/update", characterHandler.UpdateCharacter).Methods("POST")

	userAuth.HandleFunc("/delta/overall-feedback", characterHandler.SubmitOverallFeedback).Methods("POST")

	userAuth.HandleFunc("/agent/daily-topics/{id}", characterHandler.SetDailyTopics).Methods("POST")
	userAuth.HandleFunc("/agent/daily-topics/{id}", characterHandler.ClearDailyTopics).Methods("DELETE")

	userAuth.HandleFunc("/agent/engagement-rules/{id}", characterHandler.SetEngagementRules).Methods("POST")
	userAuth.HandleFunc("/agent/engagement-rules/{id}", characterHandler.ClearEngagementRules).Methods("DELETE")

	userAuth.HandleFunc("/sigma/status", elizaHandler.GetAgentStatus).Methods("GET")

	userAuth.HandleFunc("/sigma/start/{id}", elizaHandler.StartAgent).Methods("POST")
	userAuth.HandleFunc("/sigma/stop/{id}", elizaHandler.StopAgent).Methods("POST")
	userAuth.HandleFunc("/sigma/restart/{id}", elizaHandler.RestartAgent).Methods("POST")

	userAuth.HandleFunc("/sigma/validate-credentials", elizaHandler.ValidateCredentials).Methods("POST")

	userAuth.HandleFunc("/sigma/approve/{id}", elizaHandler.ApproveAction).Methods("POST")
	userAuth.HandleFunc("/sigma/reject/{id}", elizaHandler.RejectAction).Methods("POST")
	userAuth.HandleFunc("/sigma/flag/{id}", elizaHandler.FlagAction).Methods("POST")
	userAuth.HandleFunc("/sigma/flag/{id}/resolve", elizaHandler.ResolveFlaggedAction).Methods("POST")
	userAuth.HandleFunc("/actions/{id}/regenerate", elizaHandler.RegenerateAction).Methods("POST")
	userAuth.HandleFunc("/sigma/rewrite-text", elizaHandler.RewriteText).Methods("POST")

	userAuth.HandleFunc("/actions/{id}/cancel", elizaHandler.CancelScheduledAction).Methods("POST")

	// Direct chat endpoints
	userAuth.HandleFunc("/direct/start/{id}", elizaHandler.StartDirectChat).Methods("POST")
	userAuth.HandleFunc("/direct/stop/{id}", elizaHandler.StopDirectChat).Methods("POST")
	userAuth.HandleFunc("/direct/status/{id}", elizaHandler.GetDirectChatStatus).Methods("GET")

	// Sigma Engine leads endpoints
	userAuth.HandleFunc("/sigma-engine/leads/extract/{agentId}", elizaHandler.ExtractLeads).Methods("GET")
	userAuth.HandleFunc("/sigma-engine/leads/enrich", elizaHandler.EnrichLead).Methods("POST")
	userAuth.HandleFunc("/sigma-engine/leads/status/{leadId}", elizaHandler.GetLeadStatus).Methods("GET")

	// Sigma Engine Reddit endpoints
	userAuth.HandleFunc("/sigma-engine/reddit/generate-post-title", elizaHandler.GenerateRedditPostTitle).Methods("POST")
	userAuth.HandleFunc("/sigma-engine/reddit/generate-subreddit-suggestions", elizaHandler.GenerateSubredditSuggestions).Methods("POST")

	// Digital Twin Sales Intelligence endpoints
	userAuth.HandleFunc("/sigma-engine/leads/{leadId}/sales-profile", elizaHandler.GetLeadSalesProfile).Methods("GET")
	userAuth.HandleFunc("/sigma-engine/leads/{leadId}/search-memories", elizaHandler.SearchLeadMemories).Methods("POST")

	// Tone management endpoints
	userAuth.HandleFunc("/tone/analytics/{agentId}", toneHandler.GetToneAnalytics).Methods("GET")
	userAuth.HandleFunc("/tone/presets/{agentId}", toneHandler.GetTonePresets).Methods("GET")
	userAuth.HandleFunc("/tone/presets", toneHandler.CreateTonePreset).Methods("POST")
	userAuth.HandleFunc("/tone/presets/{presetId}/activate", toneHandler.ActivateTonePreset).Methods("POST")
	userAuth.HandleFunc("/tone/presets/{presetId}", toneHandler.DeleteTonePreset).Methods("DELETE")
	userAuth.HandleFunc("/tone/analytics/apply-recommendations", toneHandler.ApplyToneRecommendations).Methods("POST")
	userAuth.HandleFunc("/tone/analytics/track-selection", toneHandler.TrackToneSelection).Methods("POST")

	userAuth.HandleFunc("/users/verify", authHandler.VerifyUser).Methods("POST")

	// Reports endpoints
	userAuth.HandleFunc("/reports/generate-all", reportsHandler.GenerateAll).Methods("POST")
	userAuth.HandleFunc("/reports/generate", reportsHandler.Generate).Methods("POST")
	userAuth.HandleFunc("/reports/agent/{agentId}/latest", reportsHandler.GetAgentLatest).Methods("GET")
	userAuth.HandleFunc("/reports/agent/{agentId}", reportsHandler.GetAgentReports).Methods("GET")

	// Slack endpoints
	userAuth.HandleFunc("/slack-connect/invite", slackHandler.InviteToWorkspace).Methods("POST")

	// Admin CRM endpoints
	userAuth.PathPrefix("/crm/").HandlerFunc(crmHandler.HandleDynamicRequest)

	m.HandleFunc("/linkedin/webhook/profile/{id}", elizaHandler.HandleLinkedInWebhook).Methods("POST")
	m.HandleFunc("/linkedin/webhook/timeline/{id}", elizaHandler.HandleLinkedInWebhook).Methods("POST")

	m.HandleFunc("/stripe/webhook", stripeHandler.HandleWebhook).Methods("POST")

	m.HandleFunc("/cal/webhook", calHandler.HandleWebhook).Methods("POST")
	m.HandleFunc("/crm/contacts/links/history", crmHandler.HandleLinksHistory).Methods("GET")

	m.HandleFunc("/brand-audit/start", brandAuditHandler.StartBrandAudit).Methods("POST")
	m.HandleFunc("/brand-audit/status/{id}", brandAuditHandler.GetBrandAuditStatus).Methods("GET")
	m.HandleFunc("/brand-audit/track-cta/{id}", brandAuditHandler.TrackCTAClick).Methods("POST")

	headersOk := handlers.AllowedHeaders([]string{
		"X-Agent-ID",
		"content-type",
		"authorization",
		"Authorization",
		"accept",
		"origin",
		"Stripe-Signature",
		"X-Cal-Signature-256", // cal.com webhook signature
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
		"http://sigma-engine:3000",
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

	go func() {
		log.Println("Starting health check for sigma-engine...")
		maxRetries := 30
		retryCount := 0

		for {
			if retryCount >= maxRetries {
				log.Printf("Failed to connect to sigma-engine after %d attempts. Continuing anyway...", maxRetries)
				return
			}

			log.Printf("Sigma engine url: %s", sigmaApiUrl)
			req, err := http.NewRequest("GET", sigmaApiUrl+"/health", nil)
			if err != nil {
				log.Printf("Failed to create request (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
				retryCount++
				time.Sleep(10 * time.Second)
				continue
			}
			req.Header.Set("X-Sigma-Secret", sigmaSecret)

			client := &http.Client{}
			r, err := client.Do(req)
			if err != nil {
				log.Printf("sigma-engine not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
				retryCount++
				time.Sleep(10 * time.Second)
				continue
			}

			if r.StatusCode == 200 {
				log.Println("sigma-engine is healthy!")
				return
			}

			log.Printf("sigma-engine returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
			retryCount++
			time.Sleep(10 * time.Second)
		}
	}()
	go func() {
		log.Println("Starting health check for express API...")
		maxRetries := 30
		retryCount := 0

		for {
			if retryCount >= maxRetries {
				log.Printf("Failed to connect to express API after %d attempts. Continuing anyway...", maxRetries)
				return
			}

			log.Printf("Express API url: %s", expressApiUrl)
			req, err := http.NewRequest("GET", expressApiUrl+"/health", nil)
			if err != nil {
				log.Printf("Failed to create request (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
				retryCount++
				time.Sleep(10 * time.Second)
				continue
			}
			req.Header.Set("X-Express-Secret", expressSecret)

			client := &http.Client{}
			r, err := client.Do(req)
			if err != nil {
				log.Printf("Express API not healthy (attempt %d/%d): %v\nretrying in 5s...", retryCount+1, maxRetries, err)
				retryCount++
				time.Sleep(10 * time.Second)
				continue
			}

			if r.StatusCode == 200 {
				log.Println("Express API is healthy!")
				return
			}

			log.Printf("Express API returned status %d (attempt %d/%d). Retrying in 5s...", r.StatusCode, retryCount+1, maxRetries)
			retryCount++
			time.Sleep(10 * time.Second)
		}
	}()

	log.Printf("Starting HTTP server on :8080")
	err := http.ListenAndServe(":8080", handlers.CORS(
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
