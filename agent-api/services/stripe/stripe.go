package stripe

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"time"

	"agentapi/models"
	"agentapi/services/agents"
	"agentapi/services/supabase"

	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/invoice"
	"github.com/stripe/stripe-go/v81/subscription"
)

const (
	MonthlyPriceID         = "price_1QpI9kFfI2kt71w5oQnT28Gp"
	HourlyPriceID          = "price_1R1LQ3FfI2kt71w5GrJd61sY"
	AdditionalAgentPriceID = "price_1R1hQsFfI2kt71w5I2uZjimh"
)

type StripeService struct {
	db              *sql.DB
	agentService    agents.AgentService
	supabaseService *supabase.AgentService
}

func NewStripeService(db *sql.DB, agentService agents.AgentService, supabaseService *supabase.AgentService) *StripeService {
	return &StripeService{
		db:              db,
		agentService:    agentService,
		supabaseService: supabaseService,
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

	// wait 5 seconds
	time.Sleep(5 * time.Second)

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

	_, err = tx.Exec("DELETE FROM subscriptions WHERE subscription_id = $1", subscription.ID)
	if err != nil {
		return fmt.Errorf("error deleting subscription: %v", err)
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

	// just incase there are somehow some running agents, stop them
	// first get the users agents
	userIDStr := userID.String()
	agents, err := s.supabaseService.GetAgents(context.Background(), []string{}, &userIDStr)
	if err != nil {
		return fmt.Errorf("error getting user agents: %v", err)
	}

	// make it an array of strings
	agentIDs := make([]string, len(agents))
	for i, agent := range agents {
		agentIDs[i] = agent.ID
	}

	if len(agentIDs) > 0 {
		runningAgents, err := s.agentService.GetAgentStatus(agentIDs)
		if err != nil {
			return fmt.Errorf("error getting running agents: %v", err)
		}
		for agentID, isRunning := range runningAgents {
			if isRunning {
				uid, err := uuid.Parse(agentID)
				if err != nil {
					return fmt.Errorf("error parsing agent ID: %v", err)
				}
				err = s.agentService.StopAgent(uid)
				if err != nil {
					return fmt.Errorf("error stopping agent: %v", err)
				}
			}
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

	// Start transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// first get the user id from the subscription
	var userID uuid.UUID
	err = tx.QueryRow("SELECT user_id FROM subscriptions WHERE subscription_id = $1", subscription.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// Update the user's plan to free, the agent limit should take care of itself when the other subscriptions are deleted
	_, err = tx.Exec("UPDATE users SET plan = $1 WHERE id = $2", models.PlanFree, userID)
	if err != nil {
		return fmt.Errorf("error updating user agent limit: %v", err)
	}

	// delete the row
	_, err = tx.Exec("DELETE FROM subscriptions WHERE subscription_id = $1", subscription.ID)
	if err != nil {
		return fmt.Errorf("error deleting subscription: %v", err)
	}

	// Commit transaction before handling agent operations
	if err = tx.Commit(); err != nil {
		return fmt.Errorf("error committing transaction: %v", err)
	}

	// just incase there are somehow some running agents, stop them
	// first get the users agents
	agents, err := s.supabaseService.GetUserAgents(context.Background(), userID.String())
	if err != nil {
		return fmt.Errorf("error getting user agents: %v", err)
	}

	// make it an array of strings
	agentIDs := make([]string, len(agents))
	for i, agent := range agents {
		agentIDs[i] = agent.ID
	}

	if len(agentIDs) > 0 {
		runningAgents, err := s.agentService.GetAgentStatus(agentIDs)
		if err != nil {
			return fmt.Errorf("error getting running agents: %v", err)
		}
		for agentID, isRunning := range runningAgents {
			if isRunning {
				uid, err := uuid.Parse(agentID)
				if err != nil {
					return fmt.Errorf("error parsing agent ID: %v", err)
				}
				err = s.agentService.StopAgent(uid)
				if err != nil {
					return fmt.Errorf("error stopping agent: %v", err)
				}
			}
		}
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

	// Start transaction
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("error starting transaction: %v", err)
	}
	defer tx.Rollback()

	// first get the user id from the subscription
	var userID uuid.UUID
	err = tx.QueryRow("SELECT user_id FROM subscriptions WHERE subscription_id = $1", subscription.ID).Scan(&userID)
	if err != nil {
		return fmt.Errorf("error finding user: %v", err)
	}

	// update the user agent limit
	_, err = tx.Exec("UPDATE users SET agent_limit = agent_limit - 1 WHERE id = $1", userID)
	if err != nil {
		return fmt.Errorf("error updating user agent limit: %v", err)
	}

	// delete the row
	_, err = tx.Exec("DELETE FROM subscriptions WHERE subscription_id = $1", subscription.ID)
	if err != nil {
		return fmt.Errorf("error deleting subscription: %v", err)
	}

	// Commit transaction before stopping agents
	if err = tx.Commit(); err != nil {
		return fmt.Errorf("error committing transaction: %v", err)
	}

	// just incase there are somehow some running agents, stop them
	// first get the users agents
	agents, err := s.supabaseService.GetUserAgents(context.Background(), userID.String())
	if err != nil {
		return fmt.Errorf("error getting user agents: %v", err)
	}

	// make it an array of strings
	agentIDs := make([]string, len(agents))
	for i, agent := range agents {
		agentIDs[i] = agent.ID
	}

	if len(agentIDs) > 0 {
		runningAgents, err := s.agentService.GetAgentStatus(agentIDs)
		if err != nil {
			return fmt.Errorf("error getting running agents: %v", err)
		}
		// Only stop the first running agent found
		for agentID, isRunning := range runningAgents {
			if isRunning {
				uid, err := uuid.Parse(agentID)
				if err != nil {
					return fmt.Errorf("error parsing agent ID: %v", err)
				}
				err = s.agentService.StopAgent(uid)
				if err != nil {
					return fmt.Errorf("error stopping agent: %v", err)
				}
				break // Stop after first agent
			}
		}
	}

	log.Printf("Additional agent subscription deleted successfully")
	return nil
}
