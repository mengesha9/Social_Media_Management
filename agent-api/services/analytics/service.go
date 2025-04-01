package analytics

import (
	"agentapi/services/scraper"
	"context"
	"database/sql"
	"fmt"
	"sort"
	"time"

	"github.com/google/uuid"
)

type AnalyticsService struct {
	db *sql.DB
}

type OperationType string

const (
	OperationPost   OperationType = "post"
	OperationReply  OperationType = "reply"
	OperationRepost OperationType = "repost"
	OperationLike   OperationType = "like"
)

func NewAnalyticsService(db *sql.DB) *AnalyticsService {
	return &AnalyticsService{db: db}
}

func (s *AnalyticsService) AddMetricToCurrentHour(agentId uuid.UUID, client string, operationType OperationType) error {
	// Get the start of the current hour
	now := time.Now().UTC()
	currentHour := time.Date(now.Year(), now.Month(), now.Day(), now.Hour(), 0, 0, 0, time.UTC)

	// Construct the column name based on operation type
	var columnName string
	if operationType == OperationReply {
		columnName = "replies_sent_count"
	} else {
		columnName = fmt.Sprintf("%ss_sent_count", operationType)
	}

	// SQL query to upsert metrics for the current hour
	query := fmt.Sprintf(`
		INSERT INTO agent_metrics (time, agent_id, client, %[1]s)
		VALUES ($1, $2, $3, 1)
		ON CONFLICT (time, agent_id, client) 
		DO UPDATE SET %[1]s = agent_metrics.%[1]s + 1
		WHERE agent_metrics.time = $1 
		AND agent_metrics.agent_id = $2 
		AND agent_metrics.client = $3
	`, columnName)

	_, err := s.db.Exec(query, currentHour, agentId, client)
	if err != nil {
		return fmt.Errorf("failed to update metrics: %v", err)
	}

	return nil
}

func (s *AnalyticsService) UpdateEngagementMetrics(ctx context.Context, agentID string, data scraper.RawAnalyticsResult) error {
	// here, we need to update the engagement metrics for the agent. This happens on the agent_metrics table
	// the columns to update are likes_received_count, replies_received_count, reposts_received_count

	// first, lets sum the data, so we need to iterate over the data and sum the values
	likesReceivedCount := 0
	repliesReceivedCount := 0
	repostsReceivedCount := 0

	for _, tweet := range data.Data {
		likesReceivedCount += tweet.Likes
		repliesReceivedCount += tweet.ReplyCount
		repostsReceivedCount += tweet.RetweetCount
	}

	// now, we need to update the agent_metrics table
	// Get the start of the current hour
	now := time.Now().UTC()
	currentHour := time.Date(now.Year(), now.Month(), now.Day(), now.Hour(), 0, 0, 0, time.UTC)

	query := `
	INSERT INTO agent_metrics (time, agent_id, client, likes_received_count, replies_received_count, reposts_received_count)
	VALUES ($1, $2, 'twitter', $3, $4, $5)
	ON CONFLICT (time, agent_id, client) 
	DO UPDATE SET 
		likes_received_count = $3,
		replies_received_count = $4,
		reposts_received_count = $5
	WHERE agent_metrics.time = $1
	AND agent_metrics.agent_id = $2
	AND agent_metrics.client = 'twitter'
`

	_, err := s.db.Exec(query, currentHour, agentID, likesReceivedCount, repliesReceivedCount, repostsReceivedCount)
	if err != nil {
		return fmt.Errorf("failed to update metrics: %v", err)
	}

	return nil
}

// this function updates the top tweets for each agent
// it removes all stored top tweets for the agent and then inserts the new ones
// it inserts the top 5 liked tweets, top 5 replied tweets, and top 5 reposted tweets
func (s *AnalyticsService) UpdateTopTweets(ctx context.Context, agentID string, data scraper.RawAnalyticsResult) error {
	// first, we need to remove all stored top tweets for the agent
	query := `
		DELETE FROM agent_top_tweets WHERE agent_id = $1
	`

	_, err := s.db.Exec(query, agentID)
	if err != nil {
		return fmt.Errorf("failed to remove top tweets: %v", err)
	}

	// Helper function to sort tweets by a specific metric
	type tweetWithScore struct {
		tweet scraper.AnalyticsResultTweet
		score int
	}

	// Create sets of top tweets by different metrics
	topTweets := make(map[string]scraper.AnalyticsResultTweet)

	// Helper function to process tweets by metric
	processTweets := func(tweets []scraper.AnalyticsResultTweet, scoreFunc func(t scraper.AnalyticsResultTweet) int) []tweetWithScore {
		scored := make([]tweetWithScore, len(tweets))
		for i, t := range tweets {
			scored[i] = tweetWithScore{tweet: t, score: scoreFunc(t)}
		}
		// Sort by score in descending order
		sort.Slice(scored, func(i, j int) bool {
			return scored[i].score > scored[j].score
		})
		return scored
	}

	// Get top tweets by likes
	likedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.Likes
	})

	// Get top tweets by replies
	repliedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.ReplyCount
	})

	// Get top tweets by reposts
	repostedTweets := processTweets(data.Data, func(t scraper.AnalyticsResultTweet) int {
		return t.RetweetCount
	})

	// Add top 5 from each category, avoiding duplicates
	addTopTweets := func(tweets []tweetWithScore) {
		count := 0
		for _, t := range tweets {
			if count >= 5 {
				break
			}
			if _, exists := topTweets[t.tweet.ID]; !exists {
				topTweets[t.tweet.ID] = t.tweet
				count++
			}
		}
	}

	addTopTweets(likedTweets)
	addTopTweets(repliedTweets)
	addTopTweets(repostedTweets)

	// If we have tweets to insert, prepare the batch insert
	if len(topTweets) > 0 {
		// Prepare the insert query
		query := `
            INSERT INTO agent_top_tweets (
                agent_id, tweet, likes_count, replies_count, 
                reposts_count, posted_at, tweet_url
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        `

		// Execute batch insert for each tweet
		for _, tweet := range topTweets {
			postedAt, err := time.Parse(time.RFC3339, tweet.CreatedAt)
			if err != nil {
				return fmt.Errorf("failed to parse tweet timestamp: %v", err)
			}

			_, err = s.db.Exec(
				query,
				agentID,
				tweet.Text,
				tweet.Likes,
				tweet.ReplyCount,
				tweet.RetweetCount,
				postedAt,
				tweet.PermanentURL,
			)
			if err != nil {
				return fmt.Errorf("failed to insert top tweet: %v", err)
			}
		}
	}

	return nil
}
