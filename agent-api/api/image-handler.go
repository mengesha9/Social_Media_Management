// FILE: agent-api/api/image-handler.go

package api

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"

	"agentapi/middleware"
)

type ImageHandler struct {
	expressUrl    string
	expressSecret string
}

func NewImageHandler(expressUrl, expressSecret string) *ImageHandler {
	return &ImageHandler{
		expressUrl:    expressUrl,
		expressSecret: expressSecret,
	}
}

type GenerateImageRequest struct {
	AgentID       string  `json:"agentId"`
	Prompt        string  `json:"prompt"`
	StyleTemplate *string `json:"styleTemplate,omitempty"` // corporate, lifestyle, product, abstract
	VariantCount  *int    `json:"variantCount,omitempty"`  // 1, 2, or 3
	SourceImageID *string `json:"sourceImageId,omitempty"` // For img2img modifications
}

type ImageData struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Path      string `json:"path"`
	Size      int    `json:"size"`
	SignedURL string `json:"signedUrl,omitempty"`
}

type GenerateImageResponse struct {
	Success bool        `json:"success"`
	Images  []ImageData `json:"images,omitempty"`
	Error   string      `json:"error,omitempty"`
}

func (h *ImageHandler) GenerateImage(w http.ResponseWriter, r *http.Request) {
	// Get authenticated user from context
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	var req GenerateImageRequest
	if err := json.Unmarshal(body, &req); err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	// Validate required fields
	if req.AgentID == "" || req.Prompt == "" {
		http.Error(w, "Missing agentId or prompt", http.StatusBadRequest)
		return
	}

	// Validate prompt length
	if len(req.Prompt) > 500 {
		http.Error(w, "Prompt must be 500 characters or less", http.StatusBadRequest)
		return
	}

	// Set defaults
	defaultStyle := "corporate"
	defaultCount := 1
	if req.StyleTemplate == nil {
		req.StyleTemplate = &defaultStyle
	}
	if req.VariantCount == nil {
		req.VariantCount = &defaultCount
	}

	// Validate variantCount
	if *req.VariantCount < 1 || *req.VariantCount > 3 {
		http.Error(w, "variantCount must be between 1 and 3", http.StatusBadRequest)
		return
	}
	// Build request to Express API
	requestBody := map[string]interface{}{
		"userId":        user.ID,
		"agentId":       req.AgentID,
		"prompt":        req.Prompt,
		"styleTemplate": *req.StyleTemplate,
		"variantCount":  *req.VariantCount,
	}

	if req.SourceImageID != nil {
		requestBody["sourceImageId"] = *req.SourceImageID
	}

	jsonBody, _ := json.Marshal(requestBody)

	// Forward to Express API
	expressReq, err := http.NewRequest(
		"POST",
		h.expressUrl+"/images/generate",
		bytes.NewBuffer(jsonBody),
	)
	if err != nil {
		http.Error(w, "Failed to create request", http.StatusInternalServerError)
		return
	}

	expressReq.Header.Set("Content-Type", "application/json")
	expressReq.Header.Set("X-Express-Secret", h.expressSecret)

	// Execute request
	client := &http.Client{}
	resp, err := client.Do(expressReq)
	if err != nil {
		http.Error(w, "Failed to call Express API", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	// Read response
	respBody, _ := io.ReadAll(resp.Body)

	// Forward response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)
}
