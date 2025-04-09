package twitter_scraper

import (
	"encoding/json"
	"log"
	"net/http"

	"agentapi/services/analytics"
	"agentapi/services/scraper"

	"github.com/gorilla/mux"
)

type Handler struct {
	scraperService   *scraper.ScraperService
	analyticsService *analytics.AnalyticsService
}

func NewHandler(scraperService *scraper.ScraperService, analyticsService *analytics.AnalyticsService) *Handler {
	return &Handler{
		scraperService:   scraperService,
		analyticsService: analyticsService,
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

	err := h.analyticsService.UpdateEngagementMetrics(r.Context(), agentID, data)
	if err != nil {
		log.Printf("Error updating analytics table: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	err = h.analyticsService.UpdateTopTweets(r.Context(), agentID, data)
	if err != nil {
		log.Printf("Error updating top tweets: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Engagement metrics and top tweets updated successfully"})
}
