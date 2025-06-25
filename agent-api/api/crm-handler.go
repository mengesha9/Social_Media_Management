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
	"os"
	"strings"
)

type CRMHandler struct {
}

// FirefliesWebhookPayload represents the structure of Fireflies webhook data
type FirefliesWebhookPayload struct {
	MeetingID         string `json:"meetingId"`
	EventType         string `json:"eventType"`
	ClientReferenceID string `json:"clientReferenceId,omitempty"`
}

func NewCRMHandler() *CRMHandler {
	return &CRMHandler{}
}

// verifySignature verifies HMAC SHA-256 signature from Fireflies
func verifySignature(payload []byte, signature string, secret string) bool {
	// Store original signature for logging
	originalSignature := signature
	
	// Remove 'sha256=' prefix if present (different webhook providers use different formats)
	if strings.HasPrefix(signature, "sha256=") {
		signature = signature[7:]
	}

	// Compute HMAC SHA-256
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(payload)
	expectedSignature := hex.EncodeToString(mac.Sum(nil))

	log.Printf("Signature verification details:")
	log.Printf("  Original header value: %s", originalSignature)
	log.Printf("  Processed signature: %s", signature)
	log.Printf("  Expected signature: %s", expectedSignature)
	log.Printf("  Secret length: %d", len(secret))
	log.Printf("  Payload length: %d", len(payload))

	// Compare signatures using constant time comparison for security
	isValid := hmac.Equal([]byte(signature), []byte(expectedSignature))
	log.Printf("  Signature valid: %t", isValid)
	
	// If direct comparison fails, try with sha256= prefix added to expected
	if !isValid {
		expectedWithPrefix := "sha256=" + expectedSignature
		isValidWithPrefix := hmac.Equal([]byte(originalSignature), []byte(expectedWithPrefix))
		log.Printf("  Trying with sha256= prefix - signature valid: %t", isValidWithPrefix)
		return isValidWithPrefix
	}
	
	return isValid
}

func (h *CRMHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	// Ensure POST request
	if r.Method != http.MethodPost {
		log.Printf("Invalid request method: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Get webhook secret from environment
	endpointSecret := os.Getenv("FIREFLIES_WEBHOOK_SECRET")
	if endpointSecret == "" {
		log.Printf("FIREFLIES_WEBHOOK_SECRET environment variable is not set")
		http.Error(w, "Webhook secret not configured", http.StatusInternalServerError)
		return
	}
	
	log.Printf("Webhook secret loaded, length: %d characters", len(endpointSecret))

	payload, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request body", http.StatusBadRequest)
		return
	}

	log.Printf("Received webhook payload: %s", string(payload))

	// Get signature from header
	signature := r.Header.Get("x-hub-signature")
	if signature == "" {
		log.Printf("x-hub-signature header is missing")
		http.Error(w, "x-hub-signature header is required", http.StatusBadRequest)
		return
	}

	log.Printf("Received signature: %s", signature)

	// Verify signature
	if !verifySignature(payload, signature, endpointSecret) {
		log.Printf("Invalid signature - webhook verification failed")
		http.Error(w, "Invalid signature", http.StatusUnauthorized)
		return
	}

	log.Printf("Webhook signature verified successfully")

	// Parse JSON payload
	var webhookData FirefliesWebhookPayload
	if err := json.Unmarshal(payload, &webhookData); err != nil {
		log.Printf("Error parsing JSON payload: %v", err)
		http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
		return
	}

	log.Printf("=== FIREFLIES WEBHOOK DATA ===")
	log.Printf("Meeting ID: %s", webhookData.MeetingID)
	log.Printf("Event Type: %s", webhookData.EventType)
	log.Printf("Client Reference ID: %s", webhookData.ClientReferenceID)
	log.Printf("=== END WEBHOOK DATA ===")

	// TODO - handle other event types
	switch webhookData.EventType {
	case "Transcription completed":
		log.Printf("Processing transcription completed event for meeting: %s", webhookData.MeetingID)
		log.Printf("🦑All Fireflies webhook data🦑: %v", webhookData)
		
		// Forward to express-api for processing
		err := h.forwardToExpressAPI(webhookData)
		if err != nil {
			log.Printf("Error forwarding to express-api: %v", err)
			// Don't fail the webhook response even if forwarding fails
		}
		
	default:
		log.Printf("Unhandled event type: %s", webhookData.EventType)
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	
	response := map[string]string{
		"status":  "success",
		"message": "Webhook processed successfully",
	}
	
	jsonResponse, _ := json.Marshal(response)
	w.Write(jsonResponse)
	
	log.Printf("Webhook processed successfully for meeting: %s", webhookData.MeetingID)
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
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("express-api returned status %d: %s", resp.StatusCode, string(responseBody))
	}

	log.Printf("Successfully forwarded webhook data to express-api. Response: %s", string(responseBody))
	return nil
}