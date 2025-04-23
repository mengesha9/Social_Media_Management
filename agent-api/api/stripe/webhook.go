package stripe

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/webhook"
)

type WebhookHandler struct{}

func NewWebhookHandler() *WebhookHandler {
	return &WebhookHandler{}
}

func (h *WebhookHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	endpointSecret := os.Getenv("STRIPE_ENDPOINT_SECRET")
	if endpointSecret == "" {
		log.Printf("Error: Stripe webhook secret not found")
		http.Error(w, "Webhook secret not configured", http.StatusInternalServerError)
		return
	}

	// Read the request body
	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request body", http.StatusBadRequest)
		return
	}

	// Get the signature header
	stripeSignature := r.Header.Get("Stripe-Signature")
	if stripeSignature == "" {
		log.Printf("Error: No Stripe signature found")
		http.Error(w, "No signature", http.StatusBadRequest)
		return
	}

	// Construct and verify the event
	event, err := webhook.ConstructEvent(body, stripeSignature, endpointSecret)
	if err != nil {
		log.Printf("Error verifying webhook signature: %v", err)
		http.Error(w, "Error verifying webhook signature", http.StatusBadRequest)
		return
	}

	// Only forward specific subscription events
	subscriptionEvents := map[stripe.EventType]bool{
		"customer.subscription.created": true,
		"customer.subscription.updated": true,
		"customer.subscription.deleted": true,
	}

	if !subscriptionEvents[event.Type] {
		log.Printf("Received non-subscription event: %s", event.Type)
		w.WriteHeader(http.StatusOK)
		return
	}

	// Create a payload that matches the Stripe event structure
	payload := struct {
		Type stripe.EventType `json:"type"`
		Data struct {
			Object json.RawMessage `json:"object"`
		} `json:"data"`
	}{
		Type: event.Type,
		Data: struct {
			Object json.RawMessage `json:"object"`
		}{
			Object: event.Data.Raw,
		},
	}

	// Marshal the payload
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		log.Printf("Error marshaling event payload: %v", err)
		http.Error(w, "Error processing event", http.StatusInternalServerError)
		return
	}

	log.Printf("Forwarding webhook to Express API")
	// Forward the decoded event to the Express API
	expressAPIURL := "http://host.docker.internal:8081/stripe/webhook"
	log.Printf("Making request to: %s", expressAPIURL)

	// Create a client with a timeout and retry logic
	client := &http.Client{
		Timeout: 30 * time.Second,
		Transport: &http.Transport{
			MaxIdleConns:        100,
			MaxIdleConnsPerHost: 100,
			IdleConnTimeout:     90 * time.Second,
		},
	}

	// Retry logic
	maxRetries := 3
	var resp *http.Response
	var lastErr error

	for i := 0; i < maxRetries; i++ {
		req, err := http.NewRequest("POST", expressAPIURL, bytes.NewBuffer(payloadBytes))
		if err != nil {
			log.Printf("Error creating request to Express API: %v", err)
			http.Error(w, "Error forwarding webhook", http.StatusInternalServerError)
			return
		}

		// Set content type header
		req.Header.Set("Content-Type", "application/json")
		log.Printf("Request headers: %v", req.Header)

		resp, lastErr = client.Do(req)
		if lastErr == nil {
			break
		}

		log.Printf("Attempt %d failed: %v", i+1, lastErr)
		if i < maxRetries-1 {
			time.Sleep(time.Second * time.Duration(i+1))
		}
	}

	if lastErr != nil {
		log.Printf("Error forwarding webhook to Express API after %d attempts: %v", maxRetries, lastErr)
		http.Error(w, "Error forwarding webhook", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	log.Printf("Received response from Express API with status: %d", resp.StatusCode)

	// Read the response from Express API
	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Error reading Express API response: %v", err)
		http.Error(w, "Error reading response", http.StatusInternalServerError)
		return
	}

	// Forward the status code and response from Express API
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)
}
