package models

import (
	"time"

	"github.com/google/uuid"
)

type Subscription struct {
	ID                 uuid.UUID `json:"id" db:"id"`
	UserID             uuid.UUID `json:"user_id" db:"user_id"`
	Email              string    `json:"email" db:"email"`
	SubscriptionID     string    `json:"subscription_id" db:"subscription_id"`
	CustomerID         string    `json:"customer_id" db:"customer_id"`
	SubscriptionItemID string    `json:"subscription_item_id" db:"subscription_item_id"`
	Status             string    `json:"status" db:"status"`
	CreatedAt          time.Time `json:"created_at" db:"created_at"`
	UpdatedAt          time.Time `json:"updated_at" db:"updated_at"`
	EndAt              time.Time `json:"end_at" db:"end_at"`
	MinutesUsed        int64     `json:"minutes_used" db:"minutes_used"`
	LastUsageSync      time.Time `json:"last_usage_sync" db:"last_usage_sync"`
}

type UserPlan string

const (
	PlanFree    UserPlan = "free"
	PlanMonthly UserPlan = "monthly"
	PlanHourly  UserPlan = "hourly"
)

const (
	MonthlyPriceID = "price_1QpI9kFfI2kt71w5oQnT28Gp"
	HourlyPriceID  = "price_1R1LQ3FfI2kt71w5GrJd61sY"
	MinuteRate     = 0.28333 // $17/hour = $0.28333/minute
	BaseFee        = 50      // $50 base fee for hourly plan
)
