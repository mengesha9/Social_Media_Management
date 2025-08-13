package api

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"

	"github.com/stripe/stripe-go/v81/webhook"
)

type StripeHandler struct {
	expressSecret string
	expressUrl    string
}

func NewStripeHandler(expressSecret string, expressUrl string) *StripeHandler {
	return &StripeHandler{
		expressSecret: expressSecret,
		expressUrl:    expressUrl,
	}
}

func (h *StripeHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	endpointSecret := os.Getenv("STRIPE_ENDPOINT_SECRET")
	if endpointSecret == "" {
		log.Fatalf("STRIPE_ENDPOINT_SECRET is not set")
		http.Error(w, "STRIPE_ENDPOINT_SECRET is not set", http.StatusInternalServerError)
		return
	}

	payload, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		http.Error(w, "Error reading request body", http.StatusBadRequest)
		return
	}

	signature := r.Header.Get("Stripe-Signature")
	if signature == "" {
		log.Printf("Stripe-Signature header is not set")
		http.Error(w, "Stripe-Signature header is not set", http.StatusBadRequest)
		return
	}

	event, err := webhook.ConstructEvent(payload, signature, endpointSecret)
	if err != nil {
		log.Printf("Error constructing event: %v", err)
		http.Error(w, "Error constructing event", http.StatusBadRequest)
		return
	}

	url := ""

	switch event.Type {
	case "customer.subscription.created":
		url = h.expressUrl + "/stripe/create"
		log.Printf("[StripeHandler] Forwarding customer.subscription.created to %s", url)
	case "customer.subscription.updated":
		url = h.expressUrl + "/stripe/update"
		log.Printf("[StripeHandler] Forwarding customer.subscription.updated to %s", url)
	case "customer.subscription.deleted":
		url = h.expressUrl + "/stripe/delete"
	case "customer.subscription.trial_will_end":
		// Sent 7 days before trial ends
		url = h.expressUrl + "/stripe/trial-ending"
	case "invoice.payment_failed":
		// Payment failed, handle grace period or downgrade
		url = h.expressUrl + "/stripe/payment-failed"
	case "customer.subscription.paused":
		// Subscription paused due to payment failure
		url = h.expressUrl + "/stripe/subscription-paused"
	case "invoice.payment_succeeded":
		// Payment succeeded, send confirmation email
		url = h.expressUrl + "/stripe/payment-succeeded"
	default:
		// we ignore all other events, but uncomment this to see what is happening
		// log.Printf("Unhandled event type: %s", event.Type)
	}

	if url == "" {
		// this is the default case
		w.WriteHeader(http.StatusOK)
		return
	}

	// send a post request with appropriate body based on event type
	var body map[string]interface{}

	switch event.Type {
	case "invoice.payment_failed", "invoice.payment_succeeded":
		body = map[string]interface{}{
			"invoice":   event.Data.Raw,
			"eventType": event.Type,
		}
	case "customer.subscription.trial_will_end":
		body = map[string]interface{}{
			"subscription": event.Data.Raw,
			"eventType":    event.Type,
		}
	default:
		// Default to subscription for backward compatibility
		body = map[string]interface{}{
			"subscription": event.Data.Raw,
		}
	}

	jsonBody, err := json.Marshal(body)
	if err != nil {
		log.Printf("Error marshalling body: %v", err)
		http.Error(w, "Error marshalling body", http.StatusInternalServerError)
		return
	}

	req, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBody))
	if err != nil {
		log.Printf("Error creating request: %v", err)
		http.Error(w, "Error creating request", http.StatusInternalServerError)
		return
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Express-Secret", h.expressSecret)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("[StripeHandler] Error sending request to %s: %v", url, err)
		http.Error(w, "Error sending request", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()
	
	log.Printf("[StripeHandler] Successfully forwarded webhook to %s, got response status: %d", url, resp.StatusCode)

	w.WriteHeader(http.StatusOK)
}
