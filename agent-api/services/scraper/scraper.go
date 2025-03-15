package scraper

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
)

type ScraperService struct {
	baseURL string
}

type ScrapingJob struct {
	Username string   `json:"username"`
	Websites []string `json:"websites,omitempty"`
}

type AnalyticsJob struct {
	Username  string `json:"username"`            // Required: Twitter username to analyze
	TimeRange string `json:"timeRange,omitempty"` // Optional: Time range for analysis (24h, 7d, 14d, 30d, 12m), defaults to 7d
	RawData   bool   `json:"rawData,omitempty"`   // Optional: Whether to return raw data, defaults to false
}

type RawAnalyticsJob struct {
	AgentID   string `json:"agentId"`
	Username  string `json:"username"`
	TimeRange string `json:"timeRange,omitempty"`
}

type RawAnalyticsResult struct {
	Status      string                 `json:"status"`
	Data        []AnalyticsResultTweet `json:"data"`
	TotalTweets int                    `json:"totalTweets"`
}

type AnalyticsResultTweet struct {
	ID            string   `json:"id"`
	Text          string   `json:"text"`
	CreatedAt     string   `json:"createdAt"`
	FavoriteCount int      `json:"favorite_count"`
	Hashtags      []string `json:"hashtags"`
	IsReply       bool     `json:"isReply"`
	IsRetweet     bool     `json:"isRetweet"`
	Likes         int      `json:"likes"`
	PermanentURL  string   `json:"permanentUrl"`
	Photos        []string `json:"photos"`
	Replies       int      `json:"replies"`
	ReplyCount    int      `json:"reply_count"`
	RetweetCount  int      `json:"retweet_count"`
	Timestamp     int64    `json:"timestamp"`
	URLs          []string `json:"urls"`
	Username      string   `json:"username"`
	Videos        []struct {
		ID      string `json:"id"`
		Preview string `json:"preview"`
		URL     string `json:"url"`
	} `json:"videos"`
}

type JobResponse struct {
	Status  string     `json:"status"`
	JobID   string     `json:"jobId,omitempty"`
	Message string     `json:"message"`
	Data    *JobStatus `json:"data,omitempty"`
}

type JobStatus struct {
	JobID        string      `json:"jobId"`
	State        string      `json:"state"`
	Progress     float64     `json:"progress"`
	Result       interface{} `json:"result"`
	FailedReason string      `json:"failedReason"`
}

func NewScraperService() *ScraperService {
	return &ScraperService{
		baseURL: "http://twitter-scraper:3000/api",
	}
}

// Scraping Methods

func (s *ScraperService) SubmitScrapingJob(job ScrapingJob) (*JobResponse, error) {
	jobData, err := json.Marshal(job)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal job data: %w", err)
	}

	resp, err := http.Post(fmt.Sprintf("%s/scrape", s.baseURL), "application/json", bytes.NewBuffer(jobData))
	if err != nil {
		return nil, fmt.Errorf("failed to submit job: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) GetJobStatus(jobID string) (*JobResponse, error) {
	resp, err := http.Get(fmt.Sprintf("%s/scrape/%s", s.baseURL, jobID))
	if err != nil {
		return nil, fmt.Errorf("failed to get job status: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) GetJobResults(jobID string) (*JobResponse, error) {
	resp, err := http.Get(fmt.Sprintf("%s/scrape/%s/results", s.baseURL, jobID))
	if err != nil {
		return nil, fmt.Errorf("failed to get job results: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) CancelJob(jobID string) (*JobResponse, error) {
	req, err := http.NewRequest(http.MethodDelete, fmt.Sprintf("%s/scrape/%s", s.baseURL, jobID), nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to cancel job: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

// Analytics Methods

func (s *ScraperService) SubmitAnalyticsJob(job AnalyticsJob) (*JobResponse, error) {
	jobData, err := json.Marshal(job)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal analytics job data: %w", err)
	}

	resp, err := http.Post(fmt.Sprintf("%s/analyze", s.baseURL), "application/json", bytes.NewBuffer(jobData))
	if err != nil {
		return nil, fmt.Errorf("failed to submit analytics job: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) GetAnalyticsStatus(jobID string) (*JobResponse, error) {
	resp, err := http.Get(fmt.Sprintf("%s/analyze/%s", s.baseURL, jobID))
	if err != nil {
		return nil, fmt.Errorf("failed to get analytics status: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) GetAnalyticsResults(jobID string) (*JobResponse, error) {
	resp, err := http.Get(fmt.Sprintf("%s/analyze/%s/results", s.baseURL, jobID))
	if err != nil {
		return nil, fmt.Errorf("failed to get analytics results: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) CancelAnalyticsJob(jobID string) (*JobResponse, error) {
	req, err := http.NewRequest(http.MethodDelete, fmt.Sprintf("%s/analyze/%s", s.baseURL, jobID), nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to cancel analytics job: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}

func (s *ScraperService) SubmitRawAnalyticsJob(job RawAnalyticsJob) (*JobResponse, error) {
	jobData, err := json.Marshal(job)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal raw analytics job data: %w", err)
	}

	resp, err := http.Post(fmt.Sprintf("%s/analyze-raw", s.baseURL), "application/json", bytes.NewBuffer(jobData))
	if err != nil {
		return nil, fmt.Errorf("failed to submit raw analytics job: %w", err)
	}
	defer resp.Body.Close()

	var response JobResponse
	if err := json.NewDecoder(resp.Body).Decode(&response); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &response, nil
}
