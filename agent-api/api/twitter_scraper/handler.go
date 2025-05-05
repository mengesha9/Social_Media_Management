package twitter_scraper

import (
	"encoding/json"
	"log"
	"net/http"
	"sort"

	"agentapi/api/client"
	"agentapi/api/types"
	"agentapi/services/analytics"
	"agentapi/services/scraper"

	"github.com/gorilla/mux"
)

type Handler struct {
	scraperService   *scraper.ScraperService
	analyticsService *analytics.AnalyticsService
	client           *client.Client
}

func NewHandler(scraperService *scraper.ScraperService, analyticsService *analytics.AnalyticsService, client *client.Client) *Handler {
	return &Handler{
		scraperService:   scraperService,
		analyticsService: analyticsService,
		client:           client,
	}
}

// Scraping Handlers

func (h *Handler) SubmitScrapingJob(w http.ResponseWriter, r *http.Request) {
	var job scraper.ScrapingJob
	if err := json.NewDecoder(r.Body).Decode(&job); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	response, err := h.scraperService.SubmitScrapingJob(job)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) GetJobStatus(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.GetJobStatus(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) GetJobResults(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.GetJobResults(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) CancelJob(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.CancelJob(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// Analytics Handlers

func (h *Handler) SubmitRawAnalyticsJob(w http.ResponseWriter, r *http.Request) {
	queryParams := r.URL.Query()
	agentID := queryParams.Get("agentId")
	username := queryParams.Get("username")

	if agentID == "" || username == "" {
		http.Error(w, "Agent ID and username are required", http.StatusBadRequest)
		return
	}

	job := scraper.RawAnalyticsJob{
		AgentID:   agentID,
		Username:  username,
		TimeRange: "30d",
	}

	response, err := h.scraperService.SubmitRawAnalyticsJob(job)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
func (h *Handler) SubmitAnalyticsJob(w http.ResponseWriter, r *http.Request) {
	var job scraper.AnalyticsJob
	if err := json.NewDecoder(r.Body).Decode(&job); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	response, err := h.scraperService.SubmitAnalyticsJob(job)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) GetAnalyticsStatus(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.GetAnalyticsStatus(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) GetAnalyticsResults(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.GetAnalyticsResults(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) CancelAnalyticsJob(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["jobId"]

	response, err := h.scraperService.CancelAnalyticsJob(jobID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) SubmitAgentAnalyticsJob(agentId string, username string) (*scraper.JobResponse, error) {
	job := scraper.RawAnalyticsJob{
		AgentID:   agentId,
		Username:  username,
		TimeRange: "30d",
	}

	response, err := h.scraperService.SubmitRawAnalyticsJob(job)
	if err != nil {
		log.Printf("Error submitting raw analytics job: %v", err)
		return nil, err
	}

	return response, nil
}

func (h *Handler) UpdateAnalyticsTable(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID := vars["agentId"]

	log.Printf("Updating analytics table for agent %s", agentID)

	var data scraper.RawAnalyticsResult
	if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	likesReceivedCount := 0
	repliesReceivedCount := 0
	repostsReceivedCount := 0

	for _, tweet := range data.Data {
		likesReceivedCount += tweet.Likes
		repliesReceivedCount += tweet.ReplyCount
		repostsReceivedCount += tweet.RetweetCount
	}

	type tweetWithScore struct {
		tweet scraper.AnalyticsResultTweet
		score int
	}

	// Create sets of top tweets by different metrics
	topTweets := make(map[string]scraper.AnalyticsResultTweet)

	// Helper function to process tweets by metric
	processTweets := func(tweets []scraper.AnalyticsResultTweet, scoreFunc func(t scraper.AnalyticsResultTweet) int) []tweetWithScore {
		scored := make([]tweetWithScore, len(tweets))
		for i, t := range tweets {
			scored[i] = tweetWithScore{tweet: t, score: scoreFunc(t)}
		}
		// Sort by score in descending order
		sort.Slice(scored, func(i, j int) bool {
			return scored[i].score > scored[j].score
		})
		return scored
	}

	// Get top tweets by likes
	likedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.Likes
	})

	// Get top tweets by replies
	repliedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.ReplyCount
	})

	// Get top tweets by reposts
	repostedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.RetweetCount
	})

	// Add top 5 from each category, avoiding duplicates
	addTopTweets := func(tweets []tweetWithScore) {
		count := 0
		for _, t := range tweets {
			if count >= 5 {
				break
			}
			if _, exists := topTweets[t.tweet.ID]; !exists {
				topTweets[t.tweet.ID] = t.tweet
				count++
			}
		}
	}

	addTopTweets(likedTweets)
	addTopTweets(repliedTweets)
	addTopTweets(repostedTweets)

	// Convert map to array
	tweetsArray := make([]types.AnalyticsResultTweet, 0, len(topTweets))
	for _, tweet := range topTweets {
		tweetsArray = append(tweetsArray, types.AnalyticsResultTweet{
			Id:           tweet.ID,
			Text:         tweet.Text,
			CreatedAt:    tweet.CreatedAt,
			Likes:        tweet.Likes,
			ReplyCount:   tweet.ReplyCount,
			RetweetCount: tweet.RetweetCount,
			PermanentUrl: tweet.PermanentURL,
		})
	}

	apiData := types.PostAnalyticsUpdateTableAgentIdJSONRequestBody{
		Tweets:               tweetsArray,
		LikesReceivedCount:   likesReceivedCount,
		RepliesReceivedCount: repliesReceivedCount,
		RepostsReceivedCount: repostsReceivedCount,
	}

	err := h.client.UpdateAgentAnalytics(r.Context(), agentID, apiData)
	if err != nil {
		log.Printf("Error updating analytics table: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Engagement metrics and top tweets updated successfully"})
}
