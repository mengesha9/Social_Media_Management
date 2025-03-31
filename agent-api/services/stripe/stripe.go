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

func (s *StripeService) CreateHourlySubscription(subscription *stripe.Subscription) error {
	log.Printf("Creating hourly subscription")
	// Create a new row in the subscriptions table
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// since hourly subscriptions can only be created by free users, we skip the check for existing subscriptions

	// get userId with subscription.customer.id from db
	var userID uuid.UUID
	err = tx.QueryRow("SELECT id FROM users WHERE stripe_customer_id = $1", subscription.Customer.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// create a new row in the subscriptions table
	_, err = tx.Exec(
		"INSERT INTO subscriptions (user_id, subscription_id, customer_id, item_id, price_id, payment_status, subscription_status, period_end, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
		userID,
		subscription.ID,
		subscription.Customer.ID,
		subscription.Items.Data[0].Price.Product.ID,
		subscription.Items.Data[0].Price.ID,
		"paid",
		"active",
		time.Unix(subscription.CurrentPeriodEnd, 0),
		time.Now(),
		time.Now(),
	)
	if err != nil {
		return fmt.Errorf("error creating subscription: %v", err)
	}
	// now set the user's plan to hourly and agent limit to 1
	_, err = tx.Exec("UPDATE users SET plan = $1, agent_limit = $2 WHERE id = $3", models.PlanHourly, 1, userID)
	if err != nil {
		return fmt.Errorf("error updating user plan: %v", err)
	}
	log.Printf("Hourly subscription created successfully")
	return tx.Commit()
}

func (s *StripeService) CancelHourlySubscription(subscription *stripe.Subscription) error {
	log.Printf("Cancelling hourly subscription")
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// get userId with subscription.customer.id from db
	var userID uuid.UUID
	err = tx.QueryRow("SELECT id FROM users WHERE stripe_customer_id = $1", subscription.Customer.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	_, err = tx.Exec("UPDATE subscriptions SET canceled_at = NOW(), subscription_status = 'canceled' WHERE subscription_id = $1", subscription.ID)
	if err != nil {
		return fmt.Errorf("error updating subscription: %v", err)
	}

	// check if an active monthly subscription exists, if so, we don't need to update the user's plan
	var monthlySubscriptionID string
	err = tx.QueryRow("SELECT subscription_id FROM subscriptions WHERE user_id = $1 AND price_id = $2 AND subscription_status = 'active'", userID, MonthlyPriceID).Scan(&monthlySubscriptionID)
	if err != nil && err != sql.ErrNoRows {
		return fmt.Errorf("error finding monthly subscription: %v", err)
	}

	// if it doesn't exist, we need to set the user's plan to free
	// if it does, then it is already handled
	if err == sql.ErrNoRows {
		log.Printf("No monthly subscription found, setting user plan to free")
		_, err = tx.Exec("UPDATE users SET plan = $1, agent_limit = $2 WHERE id = $3", models.PlanFree, 1, userID)
		if err != nil {
			return fmt.Errorf("error updating user plan: %v", err)
		}
	}

	log.Printf("Hourly subscription canceled successfully")
	return tx.Commit()
}

func (s *StripeService) CreateMonthlySubscription(incomingSubscription *stripe.Subscription) error {
	log.Printf("Creating monthly subscription")
	// Create a new row in the subscriptions table
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// get userId with subscription.customer.id from db
	var userID uuid.UUID
	err = tx.QueryRow("SELECT id FROM users WHERE stripe_customer_id = $1", incomingSubscription.Customer.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// create a new row in the subscriptions table
	_, err = tx.Exec(
		"INSERT INTO subscriptions (user_id, subscription_id, customer_id, item_id, price_id, payment_status, subscription_status, period_end, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
		userID,
		incomingSubscription.ID,
		incomingSubscription.Customer.ID,
		incomingSubscription.Items.Data[0].Price.Product.ID,
		incomingSubscription.Items.Data[0].Price.ID,
		"paid",
		"active",
		time.Unix(incomingSubscription.CurrentPeriodEnd, 0),
		time.Now(),
		time.Now(),
	)
	if err != nil {
		return fmt.Errorf("error creating subscription: %v", err)
	}
	// now set the user's plan to monthly and agent limit to 1
	_, err = tx.Exec("UPDATE users SET plan = $1, agent_limit = $2 WHERE id = $3", models.PlanMonthly, 1, userID)
	if err != nil {
		return fmt.Errorf("error updating user plan: %v", err)
	}
	log.Printf("Monthly subscription created successfully")

	// finally, check if the user was upgrading their current subscription.
	var oldSubscriptionID string
	err = tx.QueryRow("SELECT subscription_id FROM subscriptions WHERE user_id = $1 AND price_id = $2 AND subscription_status = 'active'", userID, HourlyPriceID).Scan(&oldSubscriptionID)
	if err != nil && err != sql.ErrNoRows {
		return fmt.Errorf("error finding old subscription: %v", err)
	}

	if oldSubscriptionID != "" {
		// Cancel the old subscription and bill the user for what they used
		// First create a final invoice for the usage
		invoiceParams := &stripe.InvoiceParams{
			Customer:     stripe.String(incomingSubscription.Customer.ID),
			Subscription: stripe.String(oldSubscriptionID),
			AutoAdvance:  stripe.Bool(true),
		}
		_, err := invoice.New(invoiceParams)
		if err != nil {
			return fmt.Errorf("error creating final invoice: %v", err)
		}
		// now cancel the old subscription
		params := &stripe.SubscriptionCancelParams{}
		_, err = subscription.Cancel(oldSubscriptionID, params)
		if err != nil {
			return fmt.Errorf("error canceling old subscription: %v", err)
		}
		// make sure to write a case into the cancel subscription on the webhook handler
		// to avoid the race condition where this updates user to 'monthly' before the cancel event runs for hourly
		log.Printf("Old hourly subscription canceled successfully")
	}

	return tx.Commit()
}

func (s *StripeService) UpdateMonthlySubscription(incomingSubscription *stripe.Subscription) error {
	log.Printf("Updating monthly subscription: %s", incomingSubscription.ID)
	// update the row for the main subscription to be back to normal
	_, err := s.db.Exec("UPDATE subscriptions SET subscription_status = 'active', period_end = $1, canceled_at = NULL WHERE subscription_id = $2", time.Unix(incomingSubscription.CurrentPeriodEnd, 0), incomingSubscription.ID)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}
	return nil
}

func (s *StripeService) CancelMonthlySubscription(incomingSubscription *stripe.Subscription) error {
	log.Printf("Cancelling monthly subscription: %s", incomingSubscription.ID)

	// first get the user id from the subscription
	var userID uuid.UUID
	err := s.db.QueryRow("SELECT user_id FROM subscriptions WHERE subscription_id = $1", incomingSubscription.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// now check if the user is subscribed to any additional agents
	rows, err := s.db.Query("SELECT subscription_id FROM subscriptions WHERE user_id = $1 AND price_id = $2 AND subscription_status = 'active'", userID, AdditionalAgentPriceID)
	if err != nil {
		return fmt.Errorf("error finding additional agent subscriptions: %v", err)
	}
	defer rows.Close()

	var additionalAgentSubscriptionIDs []string
	for rows.Next() {
		var subscriptionID string
		if err := rows.Scan(&subscriptionID); err != nil {
			return fmt.Errorf("error scanning subscription ID: %v", err)
		}
		additionalAgentSubscriptionIDs = append(additionalAgentSubscriptionIDs, subscriptionID)
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("error iterating subscription rows: %v", err)
	}

	if len(additionalAgentSubscriptionIDs) > 0 {
		// (soft) cancel the additional agent subscriptions with stripe and let webhook handle the rest
		for _, subscriptionID := range additionalAgentSubscriptionIDs {
			_, err := subscription.Update(subscriptionID, &stripe.SubscriptionParams{
				CancelAtPeriodEnd: stripe.Bool(true),
			})
			if err != nil {
				return fmt.Errorf("error canceling additional agent subscription: %v", err)
			}
		}
	}

	// update the row for the main subscription to be canceled
	_, err = s.db.Exec("UPDATE subscriptions SET subscription_status = 'canceled', canceled_at = NOW(), period_end = $1 WHERE subscription_id = $2", time.Unix(incomingSubscription.CancelAt, 0), incomingSubscription.ID)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}

	// don't update the user's plan yet, becuase there is time remaining in current period
	log.Printf("Monthly subscription canceled successfully")
	return nil
}

func (s *StripeService) DeleteMonthlySubscription(subscription *stripe.Subscription) error {
	log.Printf("Deleting monthly subscription: %s", subscription.ID)

	// first get the user id from the subscription
	var userID uuid.UUID
	err := s.db.QueryRow("SELECT user_id FROM subscriptions WHERE subscription_id = $1", subscription.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// keep the row for records, just update the user
	_, err = s.db.Exec("UPDATE users SET plan = $1 WHERE id = $2", models.PlanFree, userID)
	if err != nil {
		return fmt.Errorf("error updating user agent limit: %v", err)
	}

	log.Printf("Monthly subscription deleted successfully")
	return nil
}

func (s *StripeService) CreateAdditionalAgentSubscription(subscription *stripe.Subscription) error {
	log.Printf("Creating additional agent subscription: %s", subscription.ID)

	// first get the user id from the subscription using the customer id
	var userID uuid.UUID
	err := s.db.QueryRow("SELECT id FROM users WHERE stripe_customer_id = $1", subscription.Customer.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// Start transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// Create new row in subscriptions table
	_, err = tx.Exec(
		"INSERT INTO subscriptions (user_id, subscription_id, customer_id, item_id, price_id, payment_status, subscription_status, period_end, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
		userID,
		subscription.ID,
		subscription.Customer.ID,
		subscription.Items.Data[0].Price.Product.ID,
		subscription.Items.Data[0].Price.ID,
		"paid",
		"active",
		time.Unix(subscription.CurrentPeriodEnd, 0),
		time.Now(),
		time.Now(),
	)
	if err != nil {
		return fmt.Errorf("error creating subscription: %v", err)
	}

	// Update user's agent limit
	_, err = tx.Exec("UPDATE users SET agent_limit = agent_limit + 1 WHERE id = $1", userID)
	if err != nil {
		return fmt.Errorf("error updating user agent limit: %v", err)
	}

	log.Printf("Additional agent subscription created successfully")
	return tx.Commit()
}

func (s *StripeService) UpdateAdditionalAgentSubscription(subscription *stripe.Subscription) error {
	log.Printf("Updating additional agent subscription: %s", subscription.ID)

	// update the row for the additional agent subscription to be back to normal
	_, err := s.db.Exec("UPDATE subscriptions SET subscription_status = 'active', period_end = $1, canceled_at = NULL WHERE subscription_id = $2", time.Unix(subscription.CurrentPeriodEnd, 0), subscription.ID)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}

	return nil
}
func (s *StripeService) CancelAdditionalAgentSubscription(subscription *stripe.Subscription) error {
	log.Printf("Cancelling additional agent subscription: %s", subscription.ID)

	// Set the subscription status to canceled
	_, err := s.db.Exec("UPDATE subscriptions SET subscription_status = 'canceled', canceled_at = NOW(), period_end = $1 WHERE subscription_id = $2", time.Unix(subscription.CancelAt, 0), subscription.ID)
	if err != nil {
		return fmt.Errorf("error updating subscription status: %v", err)
	}

	// dont update agent limit yet, because there is time remaining in current period
	log.Printf("Additional agent subscription canceled successfully")
	return nil
}

func (s *StripeService) DeleteAdditionalAgentSubscription(subscription *stripe.Subscription) error {
	log.Printf("Deleting additional agent subscription: %s", subscription.ID)

	// first get the user id from the subscription
	var userID uuid.UUID
	err := s.db.QueryRow("SELECT user_id FROM subscriptions WHERE subscription_id = $1", subscription.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// keep the row for records, just update the user
	_, err = s.db.Exec("UPDATE users SET agent_limit = agent_limit - 1 WHERE id = $1", userID)
	if err != nil {
		return fmt.Errorf("error updating user agent limit: %v", err)
	}

	log.Printf("Additional agent subscription deleted successfully")
	return nil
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
