package api

import (
	"bytes"
	"fmt"
	"io"
	"log"
	"net/http"
)

type SlackHandler struct {
	expressApiUrl string
	expressSecret string
}

func NewSlackHandler(expressApiUrl, expressSecret string) *SlackHandler {
	return &SlackHandler{
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

func (h *SlackHandler) InviteToWorkspace(w http.ResponseWriter, r *http.Request) {
	log.Printf("SlackHandler.InviteToWorkspace called")
	
	// Read request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Failed to read request", http.StatusBadRequest)
		return
	}
	defer r.Body.Close()

	// Log the incoming request
	log.Printf("Received Slack invite request from user: %s", r.Header.Get("X-User-ID"))

	// Create request to Express API
	expressURL := fmt.Sprintf("%s/slack-connect/invite", h.expressApiUrl)
	req, err := http.NewRequest("POST", expressURL, bytes.NewBuffer(body))
	if err != nil {
		log.Printf("Error creating request to Express API: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Set headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", h.expressSecret)

	// Make request to Express API
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error calling Express API: %v", err)
		http.Error(w, "Failed to process request", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Read response from Express API
	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Error reading Express API response: %v", err)
		http.Error(w, "Failed to read response", http.StatusInternalServerError)
		return
	}

	// Forward the response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)

	// Log the result
	if resp.StatusCode == http.StatusOK {
		log.Printf("Successfully processed Slack invite request")
	} else {
		log.Printf("Express API returned error status %d: %s", resp.StatusCode, string(respBody))
	}
}