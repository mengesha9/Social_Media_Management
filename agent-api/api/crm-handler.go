package api

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type CRMHandler struct {
	expressApiUrl string
	expressSecret string
}

// FirefliesWebhookPayload represents the structure of Fireflies webhook data
type FirefliesWebhookPayload struct {
	MeetingID         string `json:"meetingId"`
	EventType         string `json:"eventType"`
	ClientReferenceID string `json:"clientReferenceId,omitempty"`
	// Note: Fireflies webhook may include additional data in some cases
	Data interface{} `json:"data,omitempty"`
}

func NewCRMHandler(expressApiUrl, expressSecret string) *CRMHandler {
	return &CRMHandler{
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

// verifySignature verifies HMAC SHA-256 signature from Fireflies
func verifySignature(payload []byte, signature string, secret string) bool {
	// Compute HMAC SHA-256 (following Fireflies' Node.js example)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(payload)
	expectedSignature := "sha256=" + hex.EncodeToString(mac.Sum(nil))

	// Compare signatures using constant time comparison
	return hmac.Equal([]byte(signature), []byte(expectedSignature))
}

func (h *CRMHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	// Ensure POST request
	if r.Method != http.MethodPost {
		log.Printf("Invalid request method: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	log.Printf("Raw firefleis webhookdata: %s", r.Body)

	// Get webhook secret from environment
	endpointSecret := os.Getenv("FIREFLIES_WEBHOOK_SECRET")
	if endpointSecret == "" {
		log.Printf("FIREFLIES_WEBHOOK_SECRET environment variable is not set")
		http.Error(w, "Webhook secret not configured", http.StatusInternalServerError)
		return
	}

	payload, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request body", http.StatusBadRequest)
		return
	}

	// Get signature from header
	signature := r.Header.Get("x-hub-signature")
	if signature == "" {
		log.Printf("x-hub-signature header is missing")
		http.Error(w, "x-hub-signature header is required", http.StatusBadRequest)
		return
	}

	// Parse JSON payload
	var webhookData FirefliesWebhookPayload
	if err := json.Unmarshal(payload, &webhookData); err != nil {
		log.Printf("Error parsing JSON payload: %v", err)
		http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
		return
	}

	// Re-marshal the parsed data to match Fireflies' signature calculation
	// This ensures we use the same JSON representation that Fireflies used
	normalizedPayload, err := json.Marshal(webhookData)
	if err != nil {
		log.Printf("Error re-marshaling webhook data: %v", err)
		http.Error(w, "Error processing webhook data", http.StatusInternalServerError)
		return
	}

	// Verify signature using the normalized payload
	if !verifySignature(normalizedPayload, signature, endpointSecret) {
		log.Printf("Invalid signature for meeting %s", webhookData.MeetingID)
		log.Printf("Received signature: %s", signature)
		log.Printf("Payload used for verification: %s", string(normalizedPayload))
		http.Error(w, "Invalid signature", http.StatusUnauthorized)
		return
	}

	log.Printf("Fireflies webhook received - Meeting: %s, Event: %s", webhookData.MeetingID, webhookData.EventType)

	// Handle transcription completed events
	if webhookData.EventType == "Transcription completed" {
		log.Printf("Processing transcription for meeting: %s", webhookData.MeetingID)

		// Forward to express-api for processing
		err := h.forwardToExpressAPI(webhookData)
		if err != nil {
			log.Printf("Warning: Error forwarding to express-api: %v", err)
			log.Printf("This is expected if Fireflies webhook doesn't include full meeting data")
			// Continue processing - don't fail the webhook response
		}
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	response := map[string]string{
		"status":  "success",
		"message": "Webhook processed successfully",
	}

	jsonResponse, _ := json.Marshal(response)
	w.Write(jsonResponse)
}

// forwardToExpressAPI sends the webhook data to the express-api for processing
func (h *CRMHandler) forwardToExpressAPI(webhookData FirefliesWebhookPayload) error {
	jsonData, err := json.Marshal(webhookData)
	if err != nil {
		return fmt.Errorf("failed to marshal webhook data: %v", err)
	}

	// Create the request to express-api
	req, err := http.NewRequest("POST", "http://express-api:8081/crm/process-meeting", bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("failed to create request: %v", err)
	}

	// Set required headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", os.Getenv("EXPRESS_SECRET"))

	// Send request
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to send request to express-api: %v", err)
	}
	defer resp.Body.Close()

	// Read response
	responseBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return fmt.Errorf("failed to read response body: %v", err)
	}

	// Check if request was successful
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusAccepted {
		log.Printf("Express-api responded with status %d: %s", resp.StatusCode, string(responseBody))

		// Parse response to check if it's an expected error about missing data
		var errorResponse map[string]interface{}
		if json.Unmarshal(responseBody, &errorResponse) == nil {
			if errorMsg, ok := errorResponse["error"].(string); ok {
				if errorMsg == "Missing meeting transcript data" {
					return fmt.Errorf("express-api needs full meeting data - webhook contains only notification: %s", errorMsg)
				}
			}
		}

		return fmt.Errorf("express-api returned status %d: %s", resp.StatusCode, string(responseBody))
	}

	// Handle successful responses
	if resp.StatusCode == http.StatusAccepted {
		log.Printf("Express-api accepted webhook notification (awaiting full meeting data)")
	} else {
		log.Printf("Successfully processed webhook data with express-api")
	}

	return nil
}

// HandleDynamicRequest handles all CRM requests dynamically based on the path
func (h *CRMHandler) HandleDynamicRequest(w http.ResponseWriter, r *http.Request) {
	// Extract the CRM operation from the URL path
	// The path will be like /crm/contacts/search or /crm/meeting-assignments/assign
	path := strings.TrimPrefix(r.URL.Path, "/crm")
	if path == "" {
		path = "/"
	}

	log.Printf("Handling dynamic CRM request: %s %s", r.Method, path)

	// Build the express API URL
	targetURL, err := url.Parse(h.expressApiUrl)
	if err != nil {
		log.Printf("Failed to parse express API URL: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Set the path and query parameters
	targetURL.Path = "/crm" + path
	targetURL.RawQuery = r.URL.RawQuery

	// Read the request body if present
	var bodyBytes []byte
	if r.Body != nil {
		bodyBytes, err = io.ReadAll(r.Body)
		if err != nil {
			log.Printf("Failed to read request body: %v", err)
			http.Error(w, "Failed to read request body", http.StatusBadRequest)
			return
		}
		r.Body.Close()
	}

	// Create a new request to the express API
	req, err := http.NewRequest(r.Method, targetURL.String(), bytes.NewReader(bodyBytes))
	if err != nil {
		log.Printf("Failed to create request: %v", err)
		http.Error(w, "Failed to create request", http.StatusInternalServerError)
		return
	}

	// Set headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", h.expressSecret)

	// Forward authorization header if present
	if authHeader := r.Header.Get("Authorization"); authHeader != "" {
		req.Header.Set("Authorization", authHeader)
	}

	// Create HTTP client with timeout
	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	// Send request
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Failed to send request to express-api: %v", err)
		http.Error(w, "Failed to communicate with backend service", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	// Read response body
	responseBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Failed to read response body: %v", err)
		http.Error(w, "Failed to read response", http.StatusInternalServerError)
		return
	}

	// Copy response headers
	for name, values := range resp.Header {
		for _, value := range values {
			w.Header().Add(name, value)
		}
	}

	// Set status code and write response
	w.WriteHeader(resp.StatusCode)
	w.Write(responseBody)

	// Log errors for debugging
	if resp.StatusCode >= 400 {
		log.Printf("Express-api returned error status %d for %s", resp.StatusCode, targetURL.String())
		if len(responseBody) > 0 && len(responseBody) < 1000 {
			log.Printf("Response body: %s", string(responseBody))
		}
	}
}

// HandleContacts handles CRM contacts operations
func (h *CRMHandler) HandleContacts(w http.ResponseWriter, r *http.Request) {
	// This handler specifically for /crm/contacts endpoint
	h.proxyToExpress(w, r, "/crm/contacts")
}

// HandleMeetingAssignments handles CRM meeting assignments operations
func (h *CRMHandler) HandleMeetingAssignments(w http.ResponseWriter, r *http.Request) {
	// Extract the sub-operation from the URL
	// e.g., /crm/meeting-assignments/assign or /crm/meeting-assignments/stats
	path := strings.TrimPrefix(r.URL.Path, "/crm/meeting-assignments")
	fullPath := "/crm/meeting-assignments" + path
	h.proxyToExpress(w, r, fullPath)
}

// HandleCalendar handles CRM calendar operations
func (h *CRMHandler) HandleCalendar(w http.ResponseWriter, r *http.Request) {
	// Extract the sub-operation from the URL
	// e.g., /crm/cal/bookings/upcoming or /crm/cal/meeting-types
	path := strings.TrimPrefix(r.URL.Path, "/crm/cal")
	fullPath := "/crm/cal" + path
	h.proxyToExpress(w, r, fullPath)
}

// proxyToExpress is a helper method to proxy requests to express-api
func (h *CRMHandler) proxyToExpress(w http.ResponseWriter, r *http.Request, path string) {
	// Build the express API URL
	targetURL, err := url.Parse(h.expressApiUrl)
	if err != nil {
		log.Printf("Failed to parse express API URL: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Set the path and query parameters
	targetURL.Path = path
	targetURL.RawQuery = r.URL.RawQuery

	// Read the request body if present
	var bodyBytes []byte
	if r.Body != nil {
		bodyBytes, err = io.ReadAll(r.Body)
		if err != nil {
			log.Printf("Failed to read request body: %v", err)
			http.Error(w, "Failed to read request body", http.StatusBadRequest)
			return
		}
		r.Body.Close()
	}

	// Create a new request to the express API
	req, err := http.NewRequest(r.Method, targetURL.String(), bytes.NewReader(bodyBytes))
	if err != nil {
		log.Printf("Failed to create request: %v", err)
		http.Error(w, "Failed to create request", http.StatusInternalServerError)
		return
	}

	// Set headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", h.expressSecret)

	// Forward authorization header if present
	if authHeader := r.Header.Get("Authorization"); authHeader != "" {
		req.Header.Set("Authorization", authHeader)
	}

	// Create HTTP client with timeout
	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	// Log the request for debugging
	log.Printf("Proxying %s request to express-api: %s", r.Method, targetURL.String())

	// Send request
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Failed to send request to express-api: %v", err)
		http.Error(w, "Failed to communicate with backend service", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	// Read response body
	responseBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Failed to read response body: %v", err)
		http.Error(w, "Failed to read response", http.StatusInternalServerError)
		return
	}

	// Copy response headers
	for name, values := range resp.Header {
		for _, value := range values {
			w.Header().Add(name, value)
		}
	}

	// Set status code and write response
	w.WriteHeader(resp.StatusCode)
	w.Write(responseBody)

	// Log errors for debugging
	if resp.StatusCode >= 400 {
		log.Printf("Express-api returned error status %d for %s", resp.StatusCode, targetURL.String())
		if len(responseBody) > 0 && len(responseBody) < 1000 {
			log.Printf("Response body: %s", string(responseBody))
		}
	}
}

func (h *CRMHandler) HandleLinksHistory(w http.ResponseWriter, r *http.Request) {
	log.Printf("Handling links history request")

	// Get and validate the limit parameter
	limitStr := r.URL.Query().Get("limit")
	limit := 50
	if limitStr != "" {
		parsedLimit, err := strconv.Atoi(limitStr)
		if err != nil || parsedLimit < 1 || parsedLimit > 1000 {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{
				"error": "Invalid limit parameter. Must be between 1 and 1000",
			})
			return
		}
		limit = parsedLimit
	}

	// Get express API URL
	expressApiUrl := os.Getenv("EXPRESS_API_URL")
	if expressApiUrl == "" {
		log.Printf("EXPRESS_API_URL environment variable is not set")
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Express API URL not configured",
		})
		return
	}

	// Build URL with proper encoding
	baseURL, err := url.Parse(expressApiUrl)
	if err != nil {
		log.Printf("Invalid EXPRESS_API_URL: %v", err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Invalid Express API URL configuration",
		})
		return
	}

	// Add path and query parameters
	baseURL.Path = "/crm/contacts/links/history"
	q := baseURL.Query()
	q.Set("limit", strconv.Itoa(limit))
	baseURL.RawQuery = q.Encode()

	// Create the request to express-api
	req, err := http.NewRequest("GET", baseURL.String(), nil)
	if err != nil {
		log.Printf("Failed to create request: %v", err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Failed to create request",
		})
		return
	}

	// Set required headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", os.Getenv("EXPRESS_SECRET"))

	// Forward authorization header if present
	if authHeader := r.Header.Get("Authorization"); authHeader != "" {
		req.Header.Set("Authorization", authHeader)
	}

	// Create HTTP client with timeout
	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	// Send request
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Failed to send request: %v", err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Failed to communicate with express API",
		})
		return
	}
	defer resp.Body.Close()

	// Read response
	responseBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Failed to read response body: %v", err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Failed to read response",
		})
		return
	}

	// Forward response headers and body
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(responseBody)
}