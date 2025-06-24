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
	case "customer.subscription.updated":
		url = h.expressUrl + "/stripe/update"
	case "customer.subscription.deleted":
		url = h.expressUrl + "/stripe/delete"
	default:
		// we ignore all other events, but uncomment this to see what is happening
		// log.Printf("Unhandled event type: %s", event.Type)
	}

	if url == "" {
		// this is the default case
		w.WriteHeader(http.StatusOK)
		return
	}

	// send a post request with body {subscription: event.Data.Object} to the url
	body := map[string]interface{}{
		"subscription": event.Data.Raw,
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
	_, err = client.Do(req)
	if err != nil {
		log.Printf("Error sending request: %v", err)
		http.Error(w, "Error sending request", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
