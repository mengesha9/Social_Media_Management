package supabase

import (
	"agentapi/models"
	"agentapi/services/encryption"
	"agentapi/services/scraper"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"

	"github.com/lib/pq"
)

type AgentService struct {
	db                *sql.DB
	encryptionService *encryption.EncryptionService
}

func NewAgentService(db *sql.DB) (*AgentService, error) {
	encryptionService, err := encryption.NewEncryptionService()
	if err != nil {
		return nil, fmt.Errorf("failed to create encryption service: %v", err)
	}

	return &AgentService{
		db:                db,
		encryptionService: encryptionService,
	}, nil
}

// gets the users weekly agent usage in minutes from the last sunday to the next sunday
func (s *AgentService) GetWeeklyAgentUsage(ctx context.Context, userID string) (int, error) {
	query := `
        SELECT SUM(logged_minutes) 
        FROM agent_runtime_sessions 
        WHERE user_id = $1 
        AND start_time >= date_trunc('week', NOW())
        AND start_time < date_trunc('week', NOW()) + interval '1 week'
    `
	var totalMinutes int
	err := s.db.QueryRowContext(ctx, query, userID).Scan(&totalMinutes)
	if err != nil {
		return 0, fmt.Errorf("failed to get weekly agent usage: %v", err)
	}
	return totalMinutes, nil
}

func (s *AgentService) GetAllAgentsForScheduler(ctx context.Context) ([]models.AgentSchedulerInfo, error) {
	query := `
		SELECT 
			a.id,
			a.user_id,
			u.plan,
			u.timezone
		FROM agent_data a
		JOIN users u ON u.id = a.user_id
		WHERE u.plan = 'hourly'
	`

	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("failed to get all agents: %v", err)
	}
	defer rows.Close()

	var agents []models.AgentSchedulerInfo
	for rows.Next() {
		var agent models.AgentSchedulerInfo
		err := rows.Scan(&agent.AgentID, &agent.UserID, &agent.Plan, &agent.Timezone)
		if err != nil {
			return nil, fmt.Errorf("failed to scan agent row: %v", err)
		}
		agents = append(agents, agent)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating agent rows: %v", err)
	}

	return agents, nil
}

// modified version of GetAgent, takes a list of agentIds:
// - if list is empty, and there is no userID, then it returns all agents on platform
// - if userID is not nil, then it returns all agents for that user
// - otherwise, it returns the agents in the list
func (s *AgentService) GetAgents(ctx context.Context, agentIDs []string, userID *string) ([]models.SupabaseAgent2, error) {
	query := `
		SELECT 
			a.id,
			a.user_id,
			a.name,
			a.clients,
			a.model_provider,
			a.created_at,
			a.updated_at,
			-- Character data
			c.adjectives,
			c.bio,
			c.knowledge,
			c.lore,
			c.general_style,
			c.chat_style,
			c.post_style,
			c.topics,
			c.post_examples,
			c.plugins,
			c.system_prompt,
			c.message_examples,
			-- Auth data
			auth.twitter as twitter_auth,
			-- Background data
			bg.twitter_accounts,
			bg.websites,
			-- Behavior limits
			bl.requires_post_approval,
			bl.requires_reply_approval,
			bl.requires_repost_approval,
			bl.requires_like_approval,
			bl.post_frequency,
			bl.reply_frequency,
			bl.repost_frequency,
			bl.like_frequency
		FROM agent_data a
		JOIN characters c ON a.character_id = c.id
		LEFT JOIN agent_auth auth ON a.id = auth.agent_id
		LEFT JOIN agent_background_data bg ON a.id = bg.agent_id
		LEFT JOIN agent_behavior_limits bl ON a.id = bl.agent_id
	`

	// Build WHERE clause based on parameters
	var whereClause string
	var args []interface{}
	argCount := 1

	if len(agentIDs) > 0 {
		whereClause = fmt.Sprintf("WHERE a.id = ANY($%d)", argCount)
		args = append(args, pq.Array(agentIDs))
		argCount++
	} else if userID != nil {
		whereClause = fmt.Sprintf("WHERE a.user_id = $%d", argCount)
		args = append(args, *userID)
	}

	if whereClause != "" {
		query += " " + whereClause
	}

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to query agents: %v", err)
	}
	defer rows.Close()

	var agents []models.SupabaseAgent2
	for rows.Next() {
		var agent models.SupabaseAgent2
		var twitterAuthJSON []byte
		var messageExamplesJSON []string
		var postFrequencyJSON, replyFrequencyJSON, repostFrequencyJSON, likeFrequencyJSON []byte

		err := rows.Scan(
			&agent.ID,
			&agent.UserID,
			&agent.Name,
			pq.Array(&agent.Clients),
			&agent.ModelProvider,
			&agent.CreatedAt,
			&agent.UpdatedAt,
			pq.Array(&agent.Adjectives),
			pq.Array(&agent.Bio),
			pq.Array(&agent.Knowledge),
			pq.Array(&agent.Lore),
			pq.Array(&agent.Style.All),
			pq.Array(&agent.Style.Chat),
			pq.Array(&agent.Style.Post),
			pq.Array(&agent.Topics),
			pq.Array(&agent.PostExamples),
			pq.Array(&agent.Plugins),
			&agent.System,
			pq.Array(&messageExamplesJSON),
			&twitterAuthJSON,
			&agent.TwitterAccounts,
			&agent.Websites,
			&agent.BehaviorLimits.RequiresPostApproval,
			&agent.BehaviorLimits.RequiresReplyApproval,
			&agent.BehaviorLimits.RequiresRepostApproval,
			&agent.BehaviorLimits.RequiresLikeApproval,
			&postFrequencyJSON,
			&replyFrequencyJSON,
			&repostFrequencyJSON,
			&likeFrequencyJSON,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan agent: %v", err)
		}

		// Parse message examples
		if len(messageExamplesJSON) > 0 {
			agent.MessageExamples = make([]models.MessageExample, 0, len(messageExamplesJSON))
			for _, jsonStr := range messageExamplesJSON {
				var example models.MessageExample
				if err := json.Unmarshal([]byte(jsonStr), &example); err != nil {
					return nil, fmt.Errorf("failed to unmarshal message example: %v", err)
				}
				agent.MessageExamples = append(agent.MessageExamples, example)
			}
		}

		// Parse behavior limits
		if len(postFrequencyJSON) > 0 {
			if err := json.Unmarshal(postFrequencyJSON, &agent.BehaviorLimits.PostFrequency); err != nil {
				return nil, fmt.Errorf("failed to unmarshal post frequency: %v", err)
			}
		}
		if len(replyFrequencyJSON) > 0 {
			if err := json.Unmarshal(replyFrequencyJSON, &agent.BehaviorLimits.ReplyFrequency); err != nil {
				return nil, fmt.Errorf("failed to unmarshal reply frequency: %v", err)
			}
		}
		if len(repostFrequencyJSON) > 0 {
			if err := json.Unmarshal(repostFrequencyJSON, &agent.BehaviorLimits.RepostFrequency); err != nil {
				return nil, fmt.Errorf("failed to unmarshal repost frequency: %v", err)
			}
		}
		if len(likeFrequencyJSON) > 0 {
			if err := json.Unmarshal(likeFrequencyJSON, &agent.BehaviorLimits.LikeFrequency); err != nil {
				return nil, fmt.Errorf("failed to unmarshal like frequency: %v", err)
			}
		}

		// Parse Twitter auth settings
		if len(twitterAuthJSON) > 0 {
			var twitterAuth struct {
				Username string `json:"username"`
				Password string `json:"password"`
				Email    string `json:"email"`
			}
			if err := json.Unmarshal(twitterAuthJSON, &twitterAuth); err != nil {
				return nil, fmt.Errorf("failed to unmarshal twitter auth: %v", err)
			}
			agent.Settings.TWITTER_USERNAME = twitterAuth.Username
			agent.Settings.TWITTER_PASSWORD = twitterAuth.Password
			agent.Settings.TWITTER_EMAIL = twitterAuth.Email
		}

		agents = append(agents, agent)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating over rows: %v", err)
	}

	return agents, nil
}

func (s *AgentService) GetUserInfo(ctx context.Context, userID string) (models.SupabaseUser, error) {
	var user models.SupabaseUser
	query := `
        SELECT id, email, email_verified, full_name, stripe_customer_id, timezone, agent_limit, plan, created_at 
        FROM users 
        WHERE id = $1`

	err := s.db.QueryRowContext(ctx, query, userID).Scan(
		&user.ID,
		&user.Email,
		&user.EmailVerified,
		&user.FullName,
		&user.StripeCustomerID,
		&user.Timezone,
		&user.AgentLimit,
		&user.Plan,
		&user.CreatedAt,
	)
	if err != nil {
		return models.SupabaseUser{}, fmt.Errorf("error getting user info: %v", err)
	}
	return user, nil
}

func (s *AgentService) GetUserAgentsIDs(ctx context.Context, userID string) ([]string, error) {
	query := `
		SELECT id 
		FROM agent_data 
		WHERE user_id = $1`

	rows, err := s.db.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to query agents: %v", err)
	}
	defer rows.Close()

	var agentIDs []string
	for rows.Next() {
		var agentID string
		err := rows.Scan(&agentID)
		if err != nil {
			return nil, fmt.Errorf("failed to scan agent ID: %v", err)
		}
		agentIDs = append(agentIDs, agentID)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating over rows: %v", err)
	}

	return agentIDs, nil
}

// GetUserAgents retrieves all agents for a given user
func (s *AgentService) GetUserAgents(ctx context.Context, userID string) ([]models.SupabaseAgent, error) {
	query := `
        SELECT 
            a.id,
            a.user_id,
            a.name,
            a.clients,
            a.model_provider,
            a.created_at,
            a.updated_at,
            -- Character data
            c.adjectives,
            c.bio,
            c.knowledge,
            c.lore,
            c.general_style,
            c.chat_style,
            c.post_style,
            c.topics,
            c.post_examples,
            c.plugins,
            c.system_prompt,
            c.message_examples,
            -- Auth data
            auth.twitter as twitter_auth,
            -- Background data
            bg.twitter_accounts,
            bg.websites,
            -- Behavior limits
            bl.requires_post_approval,
            bl.requires_reply_approval,
            bl.requires_repost_approval,
            bl.requires_like_approval,
            bl.post_frequency,
            bl.reply_frequency,
            bl.repost_frequency,
            bl.like_frequency
        FROM agent_data a
        JOIN characters c ON a.character_id = c.id
        LEFT JOIN agent_auth auth ON a.id = auth.agent_id
        LEFT JOIN agent_background_data bg ON a.id = bg.agent_id
        LEFT JOIN agent_behavior_limits bl ON a.id = bl.agent_id
        WHERE a.user_id = $1`

	rows, err := s.db.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to query agents: %v", err)
	}
	defer rows.Close()

	var agents []models.SupabaseAgent
	for rows.Next() {
		var agent models.SupabaseAgent
		var twitterAuthJSON, messageExamplesJSON []byte
		var linkedIn, website sql.NullString
		var requiresPostApproval, requiresReplyApproval, requiresRepostApproval, requiresLikeApproval bool
		var postFrequency, replyFrequency, repostFrequency, likeFrequency []byte

		err := rows.Scan(
			&agent.ID,
			&agent.UserID,
			&agent.Name,
			pq.Array(&agent.Clients),
			&agent.ModelProvider,
			&agent.CreatedAt,
			&agent.UpdatedAt,
			pq.Array(&agent.Adjectives),
			pq.Array(&agent.Bio),
			pq.Array(&agent.Knowledge),
			pq.Array(&agent.Lore),
			pq.Array(&agent.Style.All),
			pq.Array(&agent.Style.Chat),
			pq.Array(&agent.Style.Post),
			pq.Array(&agent.Topics),
			pq.Array(&agent.PostExamples),
			pq.Array(&agent.Plugins),
			&agent.System,
			&messageExamplesJSON,
			&twitterAuthJSON,
			&agent.TwitterAccounts,
			&agent.Websites,
			&requiresPostApproval,
			&requiresReplyApproval,
			&requiresRepostApproval,
			&requiresLikeApproval,
			&postFrequency,
			&replyFrequency,
			&repostFrequency,
			&likeFrequency,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan agent: %v", err)
		}

		agent.TwitterAccounts = linkedIn.String
		agent.Websites = website.String

		// parse behavior limits
		if postFrequency != nil {
			var postFreqMap map[string]interface{}
			if err := json.Unmarshal(postFrequency, &postFreqMap); err != nil {
				return nil, fmt.Errorf("failed to unmarshal post frequency: %v", err)
			}
			agent.BehaviorLimits.PostFrequency.Max = int(postFreqMap["max"].(float64))
			agent.BehaviorLimits.PostFrequency.Min = int(postFreqMap["min"].(float64))
		}

		if replyFrequency != nil {
			var replyFreqMap map[string]interface{}
			if err := json.Unmarshal(replyFrequency, &replyFreqMap); err != nil {
				return nil, fmt.Errorf("failed to unmarshal reply frequency: %v", err)
			}
			agent.BehaviorLimits.ReplyFrequency.Max = int(replyFreqMap["max"].(float64))
			agent.BehaviorLimits.ReplyFrequency.Min = int(replyFreqMap["min"].(float64))
		}

		if repostFrequency != nil {
			var repostFreqMap map[string]interface{}
			if err := json.Unmarshal(repostFrequency, &repostFreqMap); err != nil {
				return nil, fmt.Errorf("failed to unmarshal repost frequency: %v", err)
			}
			agent.BehaviorLimits.RepostFrequency.Max = int(repostFreqMap["max"].(float64))
			agent.BehaviorLimits.RepostFrequency.Min = int(repostFreqMap["min"].(float64))
		}

		if likeFrequency != nil {
			var likeFreqMap map[string]interface{}
			if err := json.Unmarshal(likeFrequency, &likeFreqMap); err != nil {
				return nil, fmt.Errorf("failed to unmarshal like frequency: %v", err)
			}
			agent.BehaviorLimits.LikeFrequency.Max = int(likeFreqMap["max"].(float64))
			agent.BehaviorLimits.LikeFrequency.Min = int(likeFreqMap["min"].(float64))
		}

		agent.BehaviorLimits.RequiresPostApproval = requiresPostApproval
		agent.BehaviorLimits.RequiresReplyApproval = requiresReplyApproval
		agent.BehaviorLimits.RequiresRepostApproval = requiresRepostApproval
		agent.BehaviorLimits.RequiresLikeApproval = requiresLikeApproval

		// Parse Twitter auth settings
		if twitterAuthJSON != nil {
			var twitterAuth map[string]interface{}
			if err := json.Unmarshal(twitterAuthJSON, &twitterAuth); err != nil {
				return nil, fmt.Errorf("failed to unmarshal twitter auth: %v", err)
			}
			agent.Settings.TWITTER_USERNAME = twitterAuth["username"].(string)
			agent.Settings.TWITTER_PASSWORD = twitterAuth["password"].(string)
			agent.Settings.TWITTER_EMAIL = twitterAuth["email"].(string)
		}

		// Parse message examples
		if messageExamplesJSON != nil {
			if err := json.Unmarshal(messageExamplesJSON, &agent.MessageExamples); err != nil {
				return nil, fmt.Errorf("failed to unmarshal message examples: %v", err)
			}
		}

		agents = append(agents, agent)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating over rows: %v", err)
	}

	return agents, nil
}

// SubmitRawAnalyticsJob submits a raw analytics job for an agent
func (s *AgentService) SubmitRawAnalyticsJob(job scraper.RawAnalyticsJob) (*scraper.JobResponse, error) {
	// Create a new scraper service
	scraperService := scraper.NewScraperService()

	// Submit the job
	response, err := scraperService.SubmitRawAnalyticsJob(job)
	if err != nil {
		return nil, fmt.Errorf("failed to submit raw analytics job: %v", err)
	}

	return response, nil
}
