package stripe

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"

	stripeService "agentapi/services/stripe"

	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/webhook"
)

type WebhookHandler struct {
	stripeService *stripeService.StripeService
}

func NewWebhookHandler(stripeService *stripeService.StripeService) *WebhookHandler {
	return &WebhookHandler{
		stripeService: stripeService,
	}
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

	// Construct the event
	event, err := webhook.ConstructEvent(body, stripeSignature, endpointSecret)
	if err != nil {
		log.Printf("Error verifying webhook signature: %v", err)
		http.Error(w, "Error verifying webhook signature", http.StatusBadRequest)
		return
	}

	// Handle different event types
	switch event.Type {
	// case "invoice.payment_succeeded":
	// 	// var invoice stripe.Invoice
	// 	// err := json.Unmarshal(event.Data.Raw, &invoice)
	// 	// if err != nil {
	// 	// 	log.Printf("Error parsing invoice: %v", err)
	// 	// 	http.Error(w, "Error parsing invoice", http.StatusBadRequest)
	// 	// 	return
	// 	// }
	// 	// if err := h.stripeService.AddSubscriptionToDB(&invoice); err != nil {
	// 	// 	log.Printf("Error handling invoice payment: %v", err)
	// 	// 	http.Error(w, "Error handling invoice payment", http.StatusInternalServerError)
	// 	// 	return
	// 	// }

	// case "invoice.payment_failed":
	// 	// var invoice stripe.Invoice
	// 	// err := json.Unmarshal(event.Data.Raw, &invoice)
	// 	// if err != nil {
	// 	// 	log.Printf("Error parsing failed invoice: %v", err)
	// 	// 	http.Error(w, "Error parsing failed invoice", http.StatusBadRequest)
	// 	// 	return
	// 	// }
	// 	// if err := h.stripeService.HandleFailedPayment(&invoice); err != nil {
	// 	// 	log.Printf("Error handling failed payment: %v", err)
	// 	// 	http.Error(w, "Error handling failed payment", http.StatusInternalServerError)
	// 	// 	return
	// 	// }

	case "customer.subscription.created":
		var subscription stripe.Subscription

		err := json.Unmarshal(event.Data.Raw, &subscription)
		if err != nil {
			log.Printf("Error parsing subscription: %v", err)
			http.Error(w, "Error parsing subscription", http.StatusBadRequest)
			return
		}

		if subscription.Items.Data[0].Price.ID == stripeService.MonthlyPriceID {
			err := h.stripeService.CreateMonthlySubscription(&subscription)
			if err != nil {
				log.Printf("Error creating monthly subscription: %v", err)
				http.Error(w, "Error creating monthly subscription", http.StatusInternalServerError)
				return
			}
		} else if subscription.Items.Data[0].Price.ID == stripeService.HourlyPriceID {
			err := h.stripeService.CreateHourlySubscription(&subscription)
			if err != nil {
				log.Printf("Error creating hourly subscription: %v", err)
				http.Error(w, "Error creating hourly subscription", http.StatusInternalServerError)
				return
			}
		} else if subscription.Items.Data[0].Price.ID == stripeService.AdditionalAgentPriceID {
			err := h.stripeService.CreateAdditionalAgentSubscription(&subscription)
			if err != nil {
				log.Printf("Error creating additional agent subscription: %v", err)
				http.Error(w, "Error creating additional agent subscription", http.StatusInternalServerError)
				return
			}
		}

	case "customer.subscription.updated":
		var subscription stripe.Subscription
		err := json.Unmarshal(event.Data.Raw, &subscription)
		if err != nil {
			log.Printf("Error parsing subscription: %v", err)
			http.Error(w, "Error parsing subscription", http.StatusBadRequest)
			return
		}

		if subscription.CancelAtPeriodEnd {
			log.Printf("Subscription set to not renew, cancelling")
			if subscription.Items.Data[0].Price.ID == stripeService.MonthlyPriceID {
				err := h.stripeService.CancelMonthlySubscription(&subscription)
				if err != nil {
					log.Printf("Error updating monthly subscription: %v", err)
					http.Error(w, "Error updating monthly subscription", http.StatusInternalServerError)
					return
				}
			} else if subscription.Items.Data[0].Price.ID == stripeService.AdditionalAgentPriceID {
				err := h.stripeService.CancelAdditionalAgentSubscription(&subscription)
				if err != nil {
					log.Printf("Error updating additional agent subscription: %v", err)
					http.Error(w, "Error updating additional agent subscription", http.StatusInternalServerError)
					return
				}
			}
		} else {
			log.Printf("Subscription set to renew, no action needed, lets update it in the db")
			if subscription.Items.Data[0].Price.ID == stripeService.MonthlyPriceID {
				err := h.stripeService.UpdateMonthlySubscription(&subscription)
				if err != nil {
					log.Printf("Error updating monthly subscription: %v", err)
					http.Error(w, "Error updating monthly subscription", http.StatusInternalServerError)
					return
				}
			} else if subscription.Items.Data[0].Price.ID == stripeService.AdditionalAgentPriceID {
				err := h.stripeService.UpdateAdditionalAgentSubscription(&subscription)
				if err != nil {
					log.Printf("Error updating additional agent subscription: %v", err)
					http.Error(w, "Error updating additional agent subscription", http.StatusInternalServerError)
					return
				}
			}
		}

	case "customer.subscription.deleted":
		// were going to have to modify the way this works (prob tmrw)
		// basically this is called once the subscription actually ends and isn't paid again
		// this is when we update agent limits and user plan stuff.
		var subscription stripe.Subscription
		err := json.Unmarshal(event.Data.Raw, &subscription)
		if err != nil {
			log.Printf("Error parsing subscription: %v", err)
			http.Error(w, "Error parsing subscription", http.StatusBadRequest)
			return
		}
		if subscription.Items.Data[0].Price.ID == stripeService.MonthlyPriceID {
			err := h.stripeService.DeleteMonthlySubscription(&subscription)
			if err != nil {
				log.Printf("Error cancelling monthly subscription: %v", err)
				http.Error(w, "Error cancelling monthly subscription", http.StatusInternalServerError)
				return
			}
		} else if subscription.Items.Data[0].Price.ID == stripeService.HourlyPriceID {
			err := h.stripeService.CancelHourlySubscription(&subscription)
			if err != nil {
				log.Printf("Error cancelling hourly subscription: %v", err)
				http.Error(w, "Error cancelling hourly subscription", http.StatusInternalServerError)
				return
			}
		} else if subscription.Items.Data[0].Price.ID == stripeService.AdditionalAgentPriceID {
			err := h.stripeService.DeleteAdditionalAgentSubscription(&subscription)
			if err != nil {
				log.Printf("Error cancelling additional agent subscription: %v", err)
				http.Error(w, "Error cancelling additional agent subscription", http.StatusInternalServerError)
				return
			}
		}

	default:
		log.Printf("Unhandled stripe event type: %s", event.Type)
	}

	w.WriteHeader(http.StatusOK)
}
