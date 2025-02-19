package scrapper

import (
	"bytes"
	"io"
	"log"
	"net/http"
	"time"
)

type ScrapperJob struct {
	UserID     string  `json:"userID"`
	Prompt     string  `json:"prompt"`
	JobType    string  `json:"job_type"`
	SearchPath string  `json:"search_path"`
	AgentID    *string `json:"agentID,omitempty"`
	Status     *string `json:"status,omitempty"`
	CreatedAt  *string `json:"createdAt,omitempty"`
	UpdatedAt  *string `json:"updatedAt,omitempty"`
}

type Handler struct{}

func NewHandler() *Handler {
	return &Handler{}
}

func (h *Handler) HandleStart(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request", http.StatusBadRequest)
		return
	}

	log.Printf("Received scrapper request: %s", string(body))

	req, err := http.NewRequest("POST", "http://scrapper:5055/scraper/start", bytes.NewReader(body))
	if err != nil {
		log.Printf("Error creating request: %v", err)
		http.Error(w, "Error creating request", http.StatusInternalServerError)
		return
	}

	req.Header = r.Header
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{
		Timeout: 300 * time.Second,
	}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error forwarding request to scrapper: %v", err)
		http.Error(w, "Error contacting scrapper service", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Error reading scrapper response: %v", err)
		http.Error(w, "Error reading scrapper response", http.StatusInternalServerError)
		return
	}

	log.Printf("Scrapper response: %s", string(respBody))

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	if _, err := w.Write(respBody); err != nil {
		log.Printf("Error writing response: %v", err)
		return
	}
} 