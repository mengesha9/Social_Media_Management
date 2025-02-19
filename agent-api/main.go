package main

import (
	"bytes"
	"context"
	"io"
	"log"
	"net/http"
	"time"

	"agentapi/api/agent"
	"agentapi/api/tweets"
	"agentapi/config"
	"agentapi/services/agents"
	"agentapi/services/firebase"
	"agentapi/services/supabase"
	tweetsService "agentapi/services/tweets"

	"github.com/gorilla/handlers"
	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
)

type ScrapperJob struct {
	UserID    string    `json:"userID"`
	Prompt    string    `json:"prompt"`
	JobType   string    `json:"job_type"`
	SearchPath string   `json:"search_path"`
	AgentID   *string   `json:"agentID,omitempty"`
	Status    *string   `json:"status,omitempty"`
	CreatedAt *string   `json:"createdAt,omitempty"`
	UpdatedAt *string   `json:"updatedAt,omitempty"`
}

// handleScrapper forwards the request to the scrapper service and logs the response
func handleScrapper(w http.ResponseWriter, r *http.Request) {
	// Read request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request", http.StatusBadRequest)
		return
	}

	// Log incoming request
	log.Printf("Received scrapper request: %s", string(body))

	// Create new request with the body
	req, err := http.NewRequest("POST", "http://scrapper:5053/scraper/start", bytes.NewReader(body))
	if err != nil {
		log.Printf("Error creating request: %v", err)
		http.Error(w, "Error creating request", http.StatusInternalServerError)
		return
	}

	// Copy headers from original request
	req.Header = r.Header
	req.Header.Set("Content-Type", "application/json")

	// Send request to scrapper service
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error forwarding request to scrapper: %v", err)
		http.Error(w, "Error contacting scrapper service", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Read response body
	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Error reading scrapper response: %v", err)
		http.Error(w, "Error reading scrapper response", http.StatusInternalServerError)
		return
	}

	// Log scrapper response
	log.Printf("Scrapper response: %s", string(respBody))

	// Set response headers
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)
}

func main() {
	if err := godotenv.Load(); err != nil {
		log.Printf("Warning: .env file not found: %v", err)
	}

	ctx := context.Background()

	// Initialize Firebase
	fbConfig := config.LoadFirebaseConfig()
	firestoreClient, err := config.InitializeFirestore(ctx, fbConfig)
	if err != nil {
		log.Fatalf("Failed to create Firestore client: %v", err)
	}
	defer firestoreClient.Close()

	db, err := config.InitializeDatabase()
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer db.Close()

	// Initialize services
	firebaseService := firebase.NewAgentService(firestoreClient)
	agentService := agents.NewAgentService()
	supabaseService := supabase.NewAgentService(db)
	tweetsService.Init(firestoreClient)

	// Initialize handlers
	userAgentHandler := agent.NewUserAgentHandler(agentService, firebaseService, supabaseService)

	m := mux.NewRouter()

	// User agent routes
	m.HandleFunc("/user/agent/create", userAgentHandler.CreateUserAgent).Methods("POST")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.GetUserAgent).Methods("GET")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.DeleteUserAgent).Methods("DELETE")
	m.HandleFunc("/user/agents", userAgentHandler.ListUserAgents).Methods("GET")
	m.HandleFunc("/user/agent/{id}/stop", userAgentHandler.StopUserAgent).Methods("POST")
	m.HandleFunc("/user/agent/{id}", userAgentHandler.UpdateOrStartUserAgent).Methods("POST")
	// a new GET route that will return the agent's status
	m.HandleFunc("/user/agents/status", userAgentHandler.GetUserAgentStatus).Methods("GET")

	// Legacy agent routes
	m.HandleFunc("/agents", agent.GetAllAgents).Methods("GET")
	m.HandleFunc("/agent/start", agent.Create).Methods("POST")
	m.HandleFunc("/agent/{id}", agent.GetSingleAgent).Methods("GET")
	m.HandleFunc("/agent/{id}", agent.Delete).Methods("DELETE")
	m.HandleFunc("/agent/{id}", agent.Edit).Methods("PATCH")
	m.HandleFunc("/agent/{id}", agent.Update).Methods("POST")
	m.HandleFunc("/storage", agent.GetStorage).Methods("GET")
	m.HandleFunc("/agent/{id}/channels", agent.GetAgentChannels).Methods("GET")
	m.HandleFunc("/agent/{id}/memories/{roomId}", agent.GetAgentMemories).Methods("GET")
	m.HandleFunc("/agent/{id}/stop", agent.Stop).Methods("POST")

	// Tweet routes
	m.HandleFunc("/tweets/pending", tweets.CreatePendingTweet).Methods("POST")
	m.HandleFunc("/tweets/pending/{id}/status", tweets.GetTweetStatus).Methods("GET")
	m.HandleFunc("/tweets/pending/{id}/approve", tweets.ApprovePendingTweet).Methods("POST")

	// no longer used \/
	m.HandleFunc("/tweets/pending/{id}/listen", tweets.ListenTweetStatus).Methods("GET")
	m.HandleFunc("/tweets/pending/{id}/posted", tweets.UpdateTweetPosted).Methods("POST")
	// route to add an action (retweet, like)
	m.HandleFunc("/tweets/action/{id}", tweets.AddAction).Methods("POST")

	// Template routes
	m.HandleFunc("/user/templates", userAgentHandler.ListTemplates).Methods("GET")

	// Add scrapper endpoint
	m.HandleFunc("/scrapper/start", handleScrapper).Methods("POST")

	log.Println("Starting agent API server on :8080...")

	headersOk := handlers.AllowedHeaders([]string{
		"X-User-ID",
		"X-Agent-ID",
		"content-type",
		"authorization",
		"accept",
		"origin",
		"access-control-request-method",
		"access-control-request-headers",
	})
	originsOk := handlers.AllowedOrigins([]string{
		"http://agents.localhost.com:3000",
		"http://agents.localhost.com:8080",
		"http://localhost:3000",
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
