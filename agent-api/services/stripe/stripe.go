package stripe

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"agentapi/models"

	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v81"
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
	// First find the subscription in our database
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

	// Begin transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// Delete subscription
	_, err = tx.Exec(
		"DELETE FROM subscriptions WHERE subscription_id = $1",
		subscriptionID,
	)
	if err != nil {
		return fmt.Errorf("error deleting subscription: %v", err)
	}

	// Update user plan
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

func (s *StripeService) AddSubscriptionToDB(invoice *stripe.Invoice) error {
	// Find user by email
	log.Printf("Adding subscription to DB: %s", invoice.CustomerEmail)
	var userID uuid.UUID
	err := s.db.QueryRow(
		"SELECT id FROM users WHERE email = $1",
		invoice.CustomerEmail,
	).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// Begin transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// Insert subscription
	var subscriptionID uuid.UUID
	err = tx.QueryRow(
		`INSERT INTO subscriptions (
			id, user_id, email, subscription_id, customer_id, 
			subscription_item_id, status, created_at, updated_at, 
			end_at, hours_used
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
		) RETURNING id`,
		uuid.New(),
		userID,
		invoice.CustomerEmail,
		invoice.Subscription.ID,
		invoice.Customer.ID,
		invoice.Lines.Data[0].ID,
		invoice.Status,
		time.Now(),
		time.Now(),
		time.Unix(invoice.Lines.Data[0].Period.End, 0),
		invoice.Lines.Data[0].Quantity,
	).Scan(&subscriptionID)
	if err != nil {
		return fmt.Errorf("error inserting subscription: %v", err)
	}

	// Determine plan type based on price ID
	var plan models.UserPlan
	if invoice.Lines.Data[0].Price.ID == models.MonthlyPriceID {
		plan = models.PlanMonthly
	} else {
		plan = models.PlanHourly
	}

	// Update user plan
	_, err = tx.Exec(
		"UPDATE users SET plan = $1, stripe_subscription_id = $2 WHERE id = $3",
		plan,
		invoice.Subscription.ID,
		userID,
	)
	if err != nil {
		return fmt.Errorf("error updating user plan: %v", err)
	}

	return tx.Commit()
}

func (s *StripeService) HandleFailedPayment(invoice *stripe.Invoice) error {
	// Find user by email
	log.Printf("Handling failed payment for: %s", invoice.CustomerEmail)
	var userID uuid.UUID
	err := s.db.QueryRow(
		"SELECT id FROM users WHERE email = $1",
		invoice.CustomerEmail,
	).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// Begin transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// Update subscription status
	_, err = tx.Exec(
		"UPDATE subscriptions SET status = 'payment_failed', end_at = NULL WHERE user_id = $1",
		userID,
	)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}

	// Update user plan to free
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
