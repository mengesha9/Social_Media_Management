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

func (rt *RuntimeTracker) StartTracking(agentId uuid.UUID) error {
	// First get the user_id and plan type
	var userId uuid.UUID
	var planType string
	var customerId sql.NullString

	query := `
		SELECT ad.user_id, u.plan, s.customer_id
		FROM agent_data ad
		JOIN users u ON u.id = ad.user_id
		LEFT JOIN subscriptions s ON s.user_id = ad.user_id AND s.status = 'paid'
		WHERE ad.id = $1
		LIMIT 1`

	err := rt.db.QueryRow(query, agentId).Scan(&userId, &planType, &customerId)
	if err != nil {
		return fmt.Errorf("failed to get user details: %v", err)
	}

	// Only include customer_id if plan is hourly
	var insertQuery string
	var args []interface{}

	if planType == "hourly" && customerId.Valid {
		insertQuery = `
			INSERT INTO agent_runtime_sessions 
			(agent_id, start_time, last_health_check, customer_id) 
			VALUES ($1, NOW(), NOW(), $2)
			RETURNING id`
		args = []interface{}{agentId, customerId.String}
	} else {
		insertQuery = `
			INSERT INTO agent_runtime_sessions 
			(agent_id, start_time, last_health_check) 
			VALUES ($1, NOW(), NOW())
			RETURNING id`
		args = []interface{}{agentId}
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

	// Update the runtime session
	query := `
		UPDATE agent_runtime_sessions 
		SET end_time = NOW(),
			status = 'stopped',
			hours_logged = EXTRACT(EPOCH FROM (NOW() - start_time))/3600
		WHERE agent_id = $1 
		AND end_time IS NULL
		RETURNING hours_logged`

	var usage float64
	err := rt.db.QueryRow(query, agentId).Scan(&usage)
	if err != nil {
		return fmt.Errorf("failed to update runtime session: %v", err)
	}

	log.Printf("Updating runtime session for agent %s: %f hours", agentId, usage)

	rt.maybeSendUsageToStripe(agentId, usage)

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

			// Check if session is stopped
			var status string
			query := `SELECT status FROM agent_runtime_sessions 
					 WHERE agent_id = $1 
					 ORDER BY start_time DESC 
					 LIMIT 1`
			err := rt.db.QueryRow(query, agentId).Scan(&status)
			if err != nil {
				log.Printf("Error checking session status: %v", err)
				continue
			}

			// Exit loop if session is stopped
			if status == "stopped" {
				log.Printf("Session stopped for agent %s, ending health check loop", agentId)
				rt.stopHealthCheck(agentId)
				return
			}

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
		UPDATE agent_runtime_sessions 
		SET last_health_check = NOW(),
			health_check_failures = 0,
			updated_at = NOW()
		WHERE agent_id = $1 
		AND end_time IS NULL`

	_, err = rt.db.Exec(query, agentId)
	return err
}

func (rt *RuntimeTracker) handleHealthCheckFailure(agentId uuid.UUID) error {
	log.Printf("Handling health check failure for agent: %s", agentId.String())
	query := `
		UPDATE agent_runtime_sessions 
		SET health_check_failures = health_check_failures + 1,
			updated_at = NOW()
		WHERE agent_id = $1 
		AND end_time IS NULL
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

		// Also try to stop the agent in Eliza
		if err := stopAgentInRunner(agentId); err != nil {
			log.Printf("Failed to stop agent in runner after health check failures: %v", err)
		}
	}

	return nil
}

// this will check if the user is on an hourly plan, if so, it will send the usage to stripe to be billed.

func (rt *RuntimeTracker) maybeSendUsageToStripe(agentId uuid.UUID, usage float64) error {
	log.Printf("Maybe sending usage to Stripe for agent %s: %f hours", agentId, usage)

	// Convert usage from hours to minutes and round up to nearest integer
	usageMinutes := int(math.Ceil(usage * 60))
	log.Printf("Converting %f hours to %d minutes for agent %s", usage, usageMinutes, agentId)

	// Get the customer_id from the runtime session
	var customerId sql.NullString
	query := `
		SELECT customer_id
		FROM agent_runtime_sessions
		WHERE agent_id = $1
		ORDER BY start_time DESC
		LIMIT 1`

	err := rt.db.QueryRow(query, agentId).Scan(&customerId)
	if err != nil {
		log.Printf("Error getting runtime session details: %v", err)
		return fmt.Errorf("error getting runtime session details: %v", err)
	}

	// If customer_id is null, this is a monthly plan user - skip billing
	if !customerId.Valid {
		log.Printf("No customer_id found for agent %s, skipping usage billing", agentId)
		return nil
	}

	log.Printf("Sending usage to Stripe: %d minutes for agent %s", usageMinutes, agentId)
	// Report usage to Stripe
	params := &stripe.BillingMeterEventParams{
		EventName: stripe.String("squib_hourly_usage"),
		Payload: map[string]string{
			"value":              fmt.Sprintf("%d", usageMinutes),
			"stripe_customer_id": customerId.String,
		},
	}

	result, err := meterevent.New(params)
	if err != nil {
		log.Printf("Failed to report usage to Stripe: %v", err)
		return fmt.Errorf("failed to report usage to Stripe: %v", err)
	}

	log.Printf("Stripe result: %+v", result)

	log.Printf("Reported usage to Stripe: %d minutes for agent %s", usageMinutes, agentId)

	return nil
}
