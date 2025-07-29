package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type BrandAuditHandler struct {
	sigmaURL    string
	sigmaSecret string
}

func NewBrandAuditHandler(sigmaURL, sigmaSecret string) *BrandAuditHandler {
	return &BrandAuditHandler{
		sigmaURL:    sigmaURL,
		sigmaSecret: sigmaSecret,
	}
}

// StartBrandAudit initiates a brand audit for a LinkedIn or Twitter profile
func (h *BrandAuditHandler) StartBrandAudit(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Platform   string `json:"platform"`
		ProfileURL string `json:"profileUrl"`
		Email      string `json:"email,omitempty"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate required fields
	if req.Platform == "" || req.ProfileURL == "" {
		http.Error(w, "Platform and profileUrl are required", http.StatusBadRequest)
		return
	}

	// Validate platform
	if req.Platform != "linkedin" && req.Platform != "twitter" {
		http.Error(w, "Platform must be either 'linkedin' or 'twitter'", http.StatusBadRequest)
		return
	}

	// Forward request to sigma-engine
	sigmaReq, _ := json.Marshal(req)
	resp, err := h.callSigmaEngine("POST", "/brand-audit/start", sigmaReq)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to start brand audit: %v", err), http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Forward response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// GetBrandAuditStatus retrieves the status and results of a brand audit
func (h *BrandAuditHandler) GetBrandAuditStatus(w http.ResponseWriter, r *http.Request) {
	// Extract audit ID from URL path
	parts := strings.Split(r.URL.Path, "/")
	if len(parts) < 3 {
		http.Error(w, "Invalid URL path", http.StatusBadRequest)
		return
	}
	auditID := parts[len(parts)-1]

	// Forward request to sigma-engine
	resp, err := h.callSigmaEngine("GET", fmt.Sprintf("/brand-audit/status/%s", auditID), nil)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to get audit status: %v", err), http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Forward response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// TrackCTAClick tracks when a user clicks the CTA button on brand audit results
func (h *BrandAuditHandler) TrackCTAClick(w http.ResponseWriter, r *http.Request) {
	// Extract audit ID from URL path
	parts := strings.Split(r.URL.Path, "/")
	if len(parts) < 3 {
		http.Error(w, "Invalid URL path", http.StatusBadRequest)
		return
	}
	auditID := parts[len(parts)-1]

	// Forward request to sigma-engine
	resp, err := h.callSigmaEngine("POST", fmt.Sprintf("/brand-audit/track-cta/%s", auditID), nil)
	if err != nil {
		http.Error(w, fmt.Sprintf("Failed to track CTA click: %v", err), http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Forward response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// callSigmaEngine makes HTTP requests to the sigma-engine service
func (h *BrandAuditHandler) callSigmaEngine(method, endpoint string, body []byte) (*http.Response, error) {
	url := h.sigmaURL + endpoint

	var req *http.Request
	var err error

	if body != nil {
		req, err = http.NewRequest(method, url, bytes.NewBuffer(body))
	} else {
		req, err = http.NewRequest(method, url, nil)
	}

	if err != nil {
		return nil, err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Sigma-Secret", h.sigmaSecret)

	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	return client.Do(req)
}
