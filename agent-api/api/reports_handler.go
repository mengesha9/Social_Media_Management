package api

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	
	"github.com/gorilla/mux"
)

type ReportsHandler struct {
	expressApiUrl string
	expressSecret string
}

func NewReportsHandler(expressApiUrl, expressSecret string) *ReportsHandler {
	return &ReportsHandler{
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

// ProxyToExpress forwards the request to the express API
func (h *ReportsHandler) proxyToExpress(w http.ResponseWriter, r *http.Request, endpoint string) {
	// Read the request body
	var bodyBytes []byte
	if r.Body != nil {
		bodyBytes, _ = io.ReadAll(r.Body)
		r.Body.Close()
	}

	// Create the express API URL
	expressUrl := fmt.Sprintf("%s%s", h.expressApiUrl, endpoint)

	// Create new request
	req, err := http.NewRequest(r.Method, expressUrl, bytes.NewBuffer(bodyBytes))
	if err != nil {
		http.Error(w, "Failed to create request", http.StatusInternalServerError)
		return
	}

	// Copy headers
	for key, values := range r.Header {
		for _, value := range values {
			req.Header.Add(key, value)
		}
	}

	// Add express secret
	req.Header.Set("X-Express-Secret", h.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	// Send request
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		http.Error(w, "Failed to reach express API", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	// Copy response headers, excluding CORS headers (they're handled by the main router)
	for key, values := range resp.Header {
		// Skip CORS headers to avoid duplicates
		if key == "Access-Control-Allow-Origin" || 
		   key == "Access-Control-Allow-Methods" || 
		   key == "Access-Control-Allow-Headers" ||
		   key == "Access-Control-Allow-Credentials" ||
		   key == "Access-Control-Max-Age" ||
		   key == "Access-Control-Expose-Headers" {
			continue
		}
		for _, value := range values {
			w.Header().Add(key, value)
		}
	}

	// Copy status code
	w.WriteHeader(resp.StatusCode)

	// Copy response body
	io.Copy(w, resp.Body)
}

// GenerateAll handles POST /reports/generate-all
func (h *ReportsHandler) GenerateAll(w http.ResponseWriter, r *http.Request) {
	h.proxyToExpress(w, r, "/reports/generate-all")
}

// GetAgentLatest handles GET /reports/agent/{agentId}/latest
func (h *ReportsHandler) GetAgentLatest(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentId := vars["agentId"]
	endpoint := fmt.Sprintf("/reports/agent/%s/latest", agentId)
	h.proxyToExpress(w, r, endpoint)
}

// GetAgentReports handles GET /reports/agent/{agentId}
func (h *ReportsHandler) GetAgentReports(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentId := vars["agentId"]
	
	// Forward query parameters
	queryParams := r.URL.Query().Encode()
	endpoint := fmt.Sprintf("/reports/agent/%s", agentId)
	if queryParams != "" {
		endpoint += "?" + queryParams
	}
	
	h.proxyToExpress(w, r, endpoint)
}

// Generate handles POST /reports/generate
func (h *ReportsHandler) Generate(w http.ResponseWriter, r *http.Request) {
	h.proxyToExpress(w, r, "/reports/generate")
}