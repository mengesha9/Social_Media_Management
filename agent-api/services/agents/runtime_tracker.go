package agents

import (
	"database/sql"
	"fmt"
	"log"
	"math"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/billing/meterevent"
)

type RuntimeTracker struct {
	db            *sql.DB
	healthChecks  map[string]*time.Timer
	healthCheckMu sync.Mutex
	stripeKey     string
	hourlyMeterID string
}

func NewRuntimeTracker(db *sql.DB, stripeKey string, hourlyMeterID string) *RuntimeTracker {
	stripe.Key = stripeKey
	return &RuntimeTracker{
		db:            db,
		healthChecks:  make(map[string]*time.Timer),
		stripeKey:     stripeKey,
		hourlyMeterID: hourlyMeterID,
	}
}

// we are going to do this runtime tracking for everyone, just so we have data,
// we will only bill hourly users though
func (rt *RuntimeTracker) StartTracking(agentId uuid.UUID) error {
	var userId uuid.UUID
	var planType string
	var customerId sql.NullString
	var userTimezone string

	hourlyPriceId := "price_1R1LQ3FfI2kt71w5GrJd61sY"
	monthlyPriceId := "price_1R1hQsFfI2kt71w5I2uZjimh"

	query := `
		SELECT ad.user_id, u.plan, s.customer_id, u.timezone
		FROM agent_data ad
		JOIN users u ON u.id = ad.user_id
		LEFT JOIN subscriptions s ON s.user_id = ad.user_id 
			AND s.subscription_status = 'active'
			AND s.price_id IN ($2, $3)
		WHERE ad.id = $1
		LIMIT 1`

	err := rt.db.QueryRow(query, agentId, hourlyPriceId, monthlyPriceId).Scan(&userId, &planType, &customerId, &userTimezone)
	if err != nil {
		return fmt.Errorf("failed to get user details: %v", err)
	}

	// Insert new ongoing runtime session
	insertQuery := `
		INSERT INTO ongoing_agent_runtime_sessions (
			agent_id,
			user_id, 
			start_time,
			last_health_check,
			user_time_zone
		)
		VALUES ($1, $2, NOW(), NOW(), $3)
		RETURNING id`

	args := []interface{}{
		agentId,
		userId,
		userTimezone,
	}

	var sessionId string
	err = rt.db.QueryRow(insertQuery, args...).Scan(&sessionId)
	if err != nil {
		return fmt.Errorf("failed to create runtime session: %v", err)
	}

	// Start health check timer
	rt.startHealthCheck(agentId)

	return nil
}

func (rt *RuntimeTracker) StopTracking(agentId uuid.UUID) error {
	// Stop health check timer
	rt.stopHealthCheck(agentId)

	// select the start_time from the ongoing_agent_runtime_sessions table
	var startTime time.Time
	var userId uuid.UUID
	var tempRuntimeSessionId string
	query := `SELECT start_time, user_id, id FROM ongoing_agent_runtime_sessions WHERE agent_id = $1`
	err := rt.db.QueryRow(query, agentId).Scan(&startTime, &userId, &tempRuntimeSessionId)
	if err != nil {
		return fmt.Errorf("failed to get start time: %v", err)
	}

	// calculate the usage and round up to nearest minute
	usage := math.Ceil(time.Since(startTime).Minutes())
	log.Printf("Updating runtime session for agent %s: %f minutes", agentId, usage)

	// now insert the row to agent_runtime_sessions for data retention
	insertQuery := `
		INSERT INTO agent_runtime_sessions (
			agent_id,
			user_id,
			start_time,
			end_time,
			logged_minutes
		)
		VALUES ($1, $2, $3, NOW(), $4)
	`
	_, err = rt.db.Exec(insertQuery, agentId, userId, startTime, usage)
	if err != nil {
		return fmt.Errorf("failed to insert runtime session: %v", err)
	}

	// now delete the row from ongoing_agent_runtime_sessions
	deleteQuery := `DELETE FROM ongoing_agent_runtime_sessions WHERE id = $1`
	_, err = rt.db.Exec(deleteQuery, tempRuntimeSessionId)
	if err != nil {
		return fmt.Errorf("failed to delete runtime session: %v", err)
	}

	rt.maybeSendUsageToStripe(userId, int64(usage))

	return nil
}

func (rt *RuntimeTracker) startHealthCheck(agentId uuid.UUID) {
	log.Printf("Starting health check for agent in 30 seconds: %s", agentId.String())
	rt.healthCheckMu.Lock()
	defer rt.healthCheckMu.Unlock()

	// Cancel existing health check if any
	if timer, exists := rt.healthChecks[agentId.String()]; exists {
		timer.Stop()
	}

	// Create new timer for health checks
	timer := time.NewTimer(30 * time.Second)
	rt.healthChecks[agentId.String()] = timer

	go func() {
		for {
			<-timer.C

			// Check if session is stopped by seeing if the row exists
			var exists bool
			query := `SELECT EXISTS(SELECT 1 FROM ongoing_agent_runtime_sessions WHERE agent_id = $1)`
			err := rt.db.QueryRow(query, agentId).Scan(&exists)
			if err != nil {
				log.Printf("Error checking session status: %v", err)
				continue
			}
			// Exit loop if session is stopped
			if !exists {
				log.Printf("Session stopped for agent %s, ending health check loop", agentId)
				rt.stopHealthCheck(agentId)
				return
			}

			// otherwise, perform the health check
			if err := rt.performHealthCheck(agentId); err != nil {
				log.Printf("Health check failed for agent %s: %v", agentId, err)
			}
			timer.Reset(30 * time.Second)
		}
	}()
}

func (rt *RuntimeTracker) stopHealthCheck(agentId uuid.UUID) {
	rt.healthCheckMu.Lock()
	defer rt.healthCheckMu.Unlock()

	if timer, exists := rt.healthChecks[agentId.String()]; exists {
		timer.Stop()
		delete(rt.healthChecks, agentId.String())
	}
}

func (rt *RuntimeTracker) performHealthCheck(agentId uuid.UUID) error {
	log.Printf("Performing health check for agent: %s", agentId.String())
	// Check if agent is still running in Eliza
	status, err := getAgentStatusFromRunner([]string{agentId.String()})
	if err != nil {
		log.Printf("Error getting agent status from runner: %v", err)
		return rt.handleHealthCheckFailure(agentId)
	}

	if !status[agentId.String()] {
		log.Printf("Agent is not running in runner, handling health check failure")
		return rt.handleHealthCheckFailure(agentId)
	}

	// Update last health check time and reset failure count
	query := `
		UPDATE ongoing_agent_runtime_sessions 
		SET last_health_check = NOW(),
			health_check_failures = 0,
			updated_at = NOW()
		WHERE agent_id = $1`

	_, err = rt.db.Exec(query, agentId)
	return err
}

func (rt *RuntimeTracker) handleHealthCheckFailure(agentId uuid.UUID) error {
	log.Printf("Handling health check failure for agent: %s", agentId.String())
	query := `
		UPDATE ongoing_agent_runtime_sessions 
		SET health_check_failures = health_check_failures + 1,
			last_health_check = NOW(),
			updated_at = NOW()
		WHERE agent_id = $1
		RETURNING health_check_failures`

	var failures int
	err := rt.db.QueryRow(query, agentId).Scan(&failures)
	if err != nil {
		return fmt.Errorf("failed to update health check failures: %v", err)
	}

	// If we've failed 4 times in a row, stop tracking
	if failures >= 4 {
		log.Printf("Stopping tracking for agent due to health check failures: %s", agentId.String())
		if err := rt.StopTracking(agentId); err != nil {
			return fmt.Errorf("failed to stop tracking after health check failures: %v", err)
		}
	}

	return nil
}

// this will check if the user is on an hourly plan, if so, it will send the usage to stripe to be billed.

func (rt *RuntimeTracker) maybeSendUsageToStripe(userId uuid.UUID, usage int64) error {
	log.Printf("Maybe sending usage to Stripe for user %s: %d minutes", userId, usage)

	// Get the customer_id and plan from the userId
	var customerId sql.NullString
	var planType string
	query := `
		SELECT stripe_customer_id, plan
		FROM users
		WHERE id = $1
	`

	err := rt.db.QueryRow(query, userId).Scan(&customerId, &planType)
	if err != nil {
		log.Printf("Error getting user details: %v", err)
		return fmt.Errorf("error getting user details: %v", err)
	}

	if planType != "hourly" {
		log.Printf("User is not on an hourly plan, skipping usage billing")
		return nil
	}

	// Report usage to Stripe
	params := &stripe.BillingMeterEventParams{
		EventName: stripe.String("squib_hourly_usage"),
		Payload: map[string]string{
			"value":              fmt.Sprintf("%d", usage),
			"stripe_customer_id": customerId.String,
		},
	}

	_, err = meterevent.New(params)
	if err != nil {
		log.Printf("Failed to report usage to Stripe: %v", err)
		return fmt.Errorf("failed to report usage to Stripe: %v", err)
	}

	log.Printf("Reported usage to Stripe: %d minutes for user %s", usage, userId)

	return nil
}
