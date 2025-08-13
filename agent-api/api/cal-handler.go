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
)

type CalHandler struct {
}

// CalWebhookPayload represents the structure of Cal.com webhook data
type CalWebhookPayload struct {
	TriggerEvent string      `json:"triggerEvent"`
	CreatedAt    string      `json:"createdAt"`
	Payload      interface{} `json:"payload"`
}

// CalBookingPayload represents the booking data from Cal.com
type CalBookingPayload struct {
	BookingID   int                    `json:"bookingId,omitempty"`
	UID         string                 `json:"uid"`
	EventTypeID int                    `json:"eventTypeId"`
	Title       string                 `json:"title"`
	Description string                 `json:"description,omitempty"`
	StartTime   string                 `json:"startTime"`
	EndTime     string                 `json:"endTime"`
	Attendees   []CalAttendee          `json:"attendees"`
	Organizer   CalOrganizer           `json:"organizer"`
	Location    string                 `json:"location,omitempty"`
	MeetingURL  string                 `json:"meetingUrl,omitempty"`
	Status      string                 `json:"status"`
	Metadata    map[string]interface{} `json:"metadata,omitempty"`
	Responses   map[string]interface{} `json:"responses,omitempty"`
}

// CalAttendee represents an attendee in the booking
type CalAttendee struct {
	Email    string `json:"email"`
	Name     string `json:"name"`
	TimeZone string `json:"timeZone"`
	Locale   string `json:"locale,omitempty"`
}

// CalOrganizer represents the Cal.com organizer (host)
type CalOrganizer struct {
	ID         int    `json:"id"`
	Name       string `json:"name"`
	Email      string `json:"email"`
	TimeZone   string `json:"timeZone"`
	Username   string `json:"username,omitempty"`
	UtcOffset  int    `json:"utcOffset,omitempty"`
	TimeFormat string `json:"timeFormat,omitempty"`
}

func NewCalHandler() *CalHandler {
	return &CalHandler{}
}

// verifyCalSignature verifies HMAC SHA-256 signature from Cal.com
func verifyCalSignature(payload []byte, signature string, secret string) bool {
	// Compute HMAC SHA-256
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(payload)
	expectedSignature := hex.EncodeToString(mac.Sum(nil))

	// Compare signatures using constant time comparison
	return hmac.Equal([]byte(signature), []byte(expectedSignature))
}

func (h *CalHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	// Ensure POST request
	if r.Method != http.MethodPost {
		log.Printf("Invalid request method: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Get webhook secret from environment
	endpointSecret := os.Getenv("CAL_WEBHOOK_SECRET")
	if endpointSecret == "" {
		log.Printf("CAL_WEBHOOK_SECRET environment variable is not set")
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
	signature := r.Header.Get("X-Cal-Signature-256")
	if signature == "" {
		log.Printf("X-Cal-Signature-256 header is missing")
		http.Error(w, "X-Cal-Signature-256 header is required", http.StatusBadRequest)
		return
	}

	// Verify signature
	if !verifyCalSignature(payload, signature, endpointSecret) {
		log.Printf("Invalid signature")
		http.Error(w, "Invalid signature", http.StatusUnauthorized)
		return
	}

	// Parse JSON payload
	var webhookData CalWebhookPayload
	if err := json.Unmarshal(payload, &webhookData); err != nil {
		log.Printf("Error parsing JSON payload: %v", err)
		http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
		return
	}

	log.Printf("Cal.com webhook received - Event: %s", webhookData.TriggerEvent)

	// Forward to express-api for processing
	err = h.forwardToExpressAPI(webhookData)
	if err != nil {
		log.Printf("Error forwarding to express-api: %v", err)
		// not failing the webhook, just logging the error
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
func (h *CalHandler) forwardToExpressAPI(webhookData CalWebhookPayload) error {
	jsonData, err := json.Marshal(webhookData)
	if err != nil {
		return fmt.Errorf("failed to marshal webhook data: %v", err)
	}

	// Create the request to express-api
	req, err := http.NewRequest("POST", "http://express-api:8081/cal/webhook", bytes.NewBuffer(jsonData))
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
		return fmt.Errorf("express-api returned status %d: %s", resp.StatusCode, string(responseBody))
	}
	return nil
}
