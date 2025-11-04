package api

import (
	"bytes"
	"encoding/json"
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

func NewCRMHandler(expressApiUrl, expressSecret string) *CRMHandler {
	return &CRMHandler{
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

// HandleDynamicRequest handles all CRM requests dynamically based on the path
func (h *CRMHandler) HandleDynamicRequest(w http.ResponseWriter, r *http.Request) {
	// Extract the CRM operation from the URL path
	// The path will be like /crm/contacts/search or /crm/meeting-assignments/assign
	path := strings.TrimPrefix(r.URL.Path, "/crm")
	if path == "" {
		path = "/"
	}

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
