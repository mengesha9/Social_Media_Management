package stripe

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"agentapi/models"

	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/invoice"
	"github.com/stripe/stripe-go/v81/subscription"
	"github.com/stripe/stripe-go/v81/usagerecord"
)

const (
	MonthlyPriceID         = "price_1QpI9kFfI2kt71w5oQnT28Gp"
	HourlyPriceID          = "price_1R1LQ3FfI2kt71w5GrJd61sY"
	AdditionalAgentPriceID = "price_1R1hQsFfI2kt71w5I2uZjimh"
)

type StripeService struct {
	db *sql.DB
}

func NewStripeService(db *sql.DB) *StripeService {
	return &StripeService{
		db: db,
	}
}

func (s *StripeService) HandleCancelSubscription(subscription *stripe.Subscription) error {
	log.Printf("Handling cancel subscription: %s", subscription.ID)
	var subscriptionID string
	var userID uuid.UUID
	err := s.db.QueryRow(
		"SELECT subscription_id, user_id FROM subscriptions WHERE subscription_id = $1",
		subscription.ID,
	).Scan(&subscriptionID, &userID)
	if err != nil {
		return fmt.Errorf("error finding subscription: %v", err)
	}

	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// Check if this is an additional agent subscription
	if subscription.Items.Data[0].Price.ID == AdditionalAgentPriceID {
		log.Printf("Marking additional agent subscription as canceled: %s", subscription.ID)
		_, err = tx.Exec(
			"UPDATE subscriptions SET canceled_at = NOW() WHERE subscription_id = $1",
			subscription.ID,
		)
		if err != nil {
			return fmt.Errorf("error updating subscription: %v", err)
		}
	} else if subscription.Items.Data[0].Price.ID == HourlyPriceID {
		log.Printf("Deleting hourly subscription: %s", subscription.ID)
		_, err = tx.Exec(
			"DELETE FROM subscriptions WHERE subscription_id = $1",
			subscription.ID,
		)
		if err != nil {
			return fmt.Errorf("error deleting subscription: %v", err)
		}
		// check if there is another subscription in the db, that means they upgraded to monthly, if not, we need to set the user's plan to free
		var anotherSubscriptionID string
		err = tx.QueryRow(
			"SELECT subscription_id FROM subscriptions WHERE user_id = $1",
			userID,
		).Scan(&anotherSubscriptionID)
		if err != nil && err != sql.ErrNoRows {
			return fmt.Errorf("error updating subscription: %v", err)
		}
		if anotherSubscriptionID == "" {
			_, err = tx.Exec(
				"UPDATE users SET plan = $1, stripe_subscription_id = NULL WHERE id = $2",
				models.PlanFree,
				userID,
			)
			if err != nil {
				return fmt.Errorf("error updating user plan: %v", err)
			}
		}

	} else {
		log.Printf("Marking main subscription as canceled: %s", subscription.ID)
		// This is a main subscription cancellation
		_, err = tx.Exec(
			"UPDATE subscriptions SET canceled_at = NOW() WHERE subscription_id = $1",
			subscriptionID,
		)
		if err != nil {
			return fmt.Errorf("error updating subscription: %v", err)
		}

	}

	return tx.Commit()
}

func (s *StripeService) AddSubscriptionToDB(incomingInvoice *stripe.Invoice) error {
	log.Printf("Adding subscription to DB: %s", incomingInvoice.CustomerEmail)
	var userID uuid.UUID
	err := s.db.QueryRow(
		"SELECT id FROM users WHERE email = $1",
		incomingInvoice.CustomerEmail,
	).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// check if user is upgrading from hourly to monthly by checking if there is a subscription in DB
	var oldSubscriptionID string
	var oldSubscriptionPriceID string
	err = tx.QueryRow(
		"SELECT subscription_id, price_id FROM subscriptions WHERE user_id = $1",
		userID,
	).Scan(&oldSubscriptionID, &oldSubscriptionPriceID)
	if err != nil && err != sql.ErrNoRows {
		return fmt.Errorf("error finding subscription: %v", err)
	}

	if oldSubscriptionID != "" && oldSubscriptionPriceID == HourlyPriceID {
		// First create a final invoice for the usage
		invoiceParams := &stripe.InvoiceParams{
			Customer:     stripe.String(incomingInvoice.Customer.ID),
			Subscription: stripe.String(oldSubscriptionID),
			AutoAdvance:  stripe.Bool(true),
		}
		_, err := invoice.New(invoiceParams)
		if err != nil {
			return fmt.Errorf("error creating final invoice: %v", err)
		}

		// Then cancel the subscription
		params := &stripe.SubscriptionCancelParams{}
		_, err = subscription.Cancel(oldSubscriptionID, params)
		if err != nil {
			return fmt.Errorf("error canceling subscription: %v", err)
		}
	}
	// Handle additional agent subscription
	if len(incomingInvoice.Lines.Data) > 0 && incomingInvoice.Lines.Data[0].Price.ID == AdditionalAgentPriceID {
		// Increment the agent limit for the user
		_, err = tx.Exec(
			"UPDATE users SET agent_limit = agent_limit + 1 WHERE id = $1",
			userID,
		)
		if err != nil {
			return fmt.Errorf("error updating agent limit: %v", err)
		}
	}

	var subscriptionID uuid.UUID
	err = tx.QueryRow(
		`INSERT INTO subscriptions (
			id, user_id, email, subscription_id, customer_id, 
			subscription_item_id, price_id, status, created_at, updated_at, 
			end_at, minutes_used, last_usage_sync
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
		) RETURNING id`,
		uuid.New(),
		userID,
		incomingInvoice.CustomerEmail,
		incomingInvoice.Subscription.ID,
		incomingInvoice.Customer.ID,
		incomingInvoice.Lines.Data[0].ID,
		incomingInvoice.Lines.Data[0].Price.ID,
		incomingInvoice.Status,
		time.Now(),
		time.Now(),
		time.Unix(incomingInvoice.Lines.Data[0].Period.End, 0),
		0,
		time.Now(),
	).Scan(&subscriptionID)
	if err != nil {
		return fmt.Errorf("error inserting subscription: %v", err)
	}

	var plan models.UserPlan
	if incomingInvoice.Lines.Data[0].Price.ID == MonthlyPriceID {
		plan = models.PlanMonthly
	} else if incomingInvoice.Lines.Data[0].Price.ID == HourlyPriceID {
		plan = models.PlanHourly
	}

	// Only update the user's plan if this is not an additional agent subscription
	if incomingInvoice.Lines.Data[0].Price.ID != AdditionalAgentPriceID {
		_, err = tx.Exec(
			"UPDATE users SET plan = $1, stripe_subscription_id = $2, stripe_customer_id = $3 WHERE id = $4",
			plan,
			incomingInvoice.Subscription.ID,
			incomingInvoice.Customer.ID,
			userID,
		)
		if err != nil {
			return fmt.Errorf("error updating user plan: %v", err)
		}
	}

	return tx.Commit()
}

func (s *StripeService) HandleFailedPayment(invoice *stripe.Invoice) error {
	log.Printf("Handling failed payment for: %s", invoice.CustomerEmail)
	var userID uuid.UUID
	err := s.db.QueryRow(
		"SELECT id FROM users WHERE email = $1",
		invoice.CustomerEmail,
	).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(
		"UPDATE subscriptions SET status = 'payment_failed', end_at = NULL WHERE user_id = $1",
		userID,
	)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}

	_, err = tx.Exec(
		"UPDATE users SET plan = $1, stripe_subscription_id = NULL WHERE id = $2",
		models.PlanFree,
		userID,
	)
	if err != nil {
		return fmt.Errorf("error updating user plan: %v", err)
	}

	return tx.Commit()
}

// UpdateUsageRecord updates the usage record in Stripe and our database
func (s *StripeService) UpdateUsageRecord(subscriptionID string, minutesUsed int64) error {
	var subscription models.Subscription
	err := s.db.QueryRow(
		`SELECT id, subscription_item_id, minutes_used, last_usage_sync 
		FROM subscriptions WHERE subscription_id = $1`,
		subscriptionID,
	).Scan(&subscription.ID, &subscription.SubscriptionItemID, &subscription.MinutesUsed, &subscription.LastUsageSync)
	if err != nil {
		return fmt.Errorf("error finding subscription: %v", err)
	}

	// Create usage record
	params := &stripe.UsageRecordParams{
		SubscriptionItem: stripe.String(subscription.SubscriptionItemID),
		Quantity:         stripe.Int64(minutesUsed),
		Timestamp:        stripe.Int64(time.Now().Unix()),
		Action:           stripe.String("set"),
	}

	_, err = usagerecord.New(params)
	if err != nil {
		return fmt.Errorf("error updating stripe usage record: %v", err)
	}

	// Update our database
	_, err = s.db.Exec(
		`UPDATE subscriptions 
		SET minutes_used = $1, last_usage_sync = $2 
		WHERE id = $3`,
		minutesUsed,
		time.Now(),
		subscription.ID,
	)
	if err != nil {
		return fmt.Errorf("error updating subscription usage: %v", err)
	}

	return nil
}
