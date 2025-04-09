package supabase

import (
	"agentapi/models"
	"agentapi/services/encryption"
	"agentapi/services/scraper"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"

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

func (s *AgentService) UpdateAgent(ctx context.Context, userID string, agentID string, agent models.SupabaseAgent) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		log.Printf("Failed to begin transaction: %v", err)
		return fmt.Errorf("failed to begin transaction: %v", err)
	}
	defer tx.Rollback()

	// First, update the character data
	var messageExamplesJSON []byte
	if len(agent.MessageExamples) > 0 {
		var err error
		messageExamplesJSON, err = json.Marshal(agent.MessageExamples)
		if err != nil {
			log.Printf("Failed to marshal message examples: %v", err)
			return fmt.Errorf("failed to marshal message examples: %v", err)
		}
	}

	characterQuery := `
        UPDATE characters c
        SET 
            adjectives = $1,
            bio = $2,
            knowledge = $3,
            lore = $4,
            general_style = $5,
            chat_style = $6,
            post_style = $7,
            topics = $8,
            post_examples = $9,
            plugins = $10,
            system_prompt = $11,
            message_examples = $12
        FROM agent_data a
        WHERE a.character_id = c.id
        AND a.id = $13 
        AND a.user_id = $14`

	_, err = tx.ExecContext(ctx, characterQuery,
		pq.Array(agent.Adjectives),
		pq.Array(agent.Bio),
		pq.Array(agent.Knowledge),
		pq.Array(agent.Lore),
		pq.Array(agent.Style.All),
		pq.Array(agent.Style.Chat),
		pq.Array(agent.Style.Post),
		pq.Array(agent.Topics),
		pq.Array(agent.PostExamples),
		pq.Array(agent.Plugins),
		agent.System,
		messageExamplesJSON,
		agentID,
		userID,
	)
	if err != nil {
		log.Printf("Failed to update character: %v", err)
		return fmt.Errorf("failed to update character: %v", err)
	}

	// Update the main agent data
	agentQuery := `
        UPDATE agent_data
        SET 
            name = $1,
            clients = $2,
            model_provider = $3,
            updated_at = NOW()
        WHERE id = $4 AND user_id = $5`

	_, err = tx.ExecContext(ctx, agentQuery,
		agent.Name,
		pq.Array(agent.Clients),
		agent.ModelProvider,
		agentID,
		userID,
	)
	if err != nil {
		log.Printf("Failed to update agent: %v", err)
		return fmt.Errorf("failed to update agent: %v", err)
	}

	// Update agent auth
	twitterAuth := map[string]interface{}{
		"username": agent.Settings.TWITTER_USERNAME,
		"password": agent.Settings.TWITTER_PASSWORD,
		"email":    agent.Settings.TWITTER_EMAIL,
	}
	twitterAuthJSON, err := json.Marshal(twitterAuth)
	if err != nil {
		log.Printf("Failed to marshal twitter auth: %v", err)
		return fmt.Errorf("failed to marshal twitter auth: %v", err)
	}

	authQuery := `
        UPDATE agent_auth
        SET twitter = $1
        WHERE agent_id = $2`

	_, err = tx.ExecContext(ctx, authQuery,
		twitterAuthJSON,
		agentID,
	)
	if err != nil {
		log.Printf("Failed to update agent auth: %v", err)
		return fmt.Errorf("failed to update agent auth: %v", err)
	}

	// Update background data
	backgroundQuery := `
        UPDATE agent_background_data
        SET 
            linked_in = $1,
            website = $2
        WHERE agent_id = $3`

	_, err = tx.ExecContext(ctx, backgroundQuery,
		agent.LinkedIn,
		agent.Website,
		agentID,
	)
	if err != nil {
		log.Printf("Failed to update background data: %v", err)
		return fmt.Errorf("failed to update background data: %v", err)
	}

	// Update behavior limits
	maxInterval := agent.BehaviorLimits.PostFrequency.Max
	minInterval := agent.BehaviorLimits.PostFrequency.Min

	postFrequency := map[string]interface{}{
		"min": minInterval,
		"max": maxInterval,
	}
	replyFrequency := map[string]interface{}{
		"min": 5,
		"max": 10,
	}
	repostFrequency := map[string]interface{}{
		"min": 15,
		"max": 25,
	}
	likeFrequency := map[string]interface{}{
		"min": 20,
		"max": 40,
	}

	behaviorQuery := `
        UPDATE agent_behavior_limits
        SET 
			requires_post_approval = $1,
			requires_reply_approval = $2,
			requires_repost_approval = $3,
			requires_like_approval = $4,
			post_frequency = $5,
			reply_frequency = $6,
			repost_frequency = $7,
			like_frequency = $8
        WHERE agent_id = $9`

	_, err = tx.ExecContext(ctx, behaviorQuery,
		true,
		true,
		true,
		true,
		postFrequency,
		replyFrequency,
		repostFrequency,
		likeFrequency,
		agentID,
	)
	if err != nil {
		log.Printf("Failed to update behavior limits: %v", err)
		return fmt.Errorf("failed to update behavior limits: %v", err)
	}

	if err = tx.Commit(); err != nil {
		log.Printf("Failed to commit transaction: %v", err)
		return fmt.Errorf("failed to commit transaction: %v", err)
	}

	return nil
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
func (s *AgentService) GetAgents(ctx context.Context, agentIDs []string, userID *string) ([]models.SupabaseAgent, error) {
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
			bg.linked_in,
			bg.website,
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

	var agents []models.SupabaseAgent
	for rows.Next() {
		var agent models.SupabaseAgent
		var twitterAuthJSON, messageExamplesJSON []byte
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
			&messageExamplesJSON,
			&twitterAuthJSON,
			&agent.LinkedIn,
			&agent.Website,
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
			if err := json.Unmarshal(messageExamplesJSON, &agent.MessageExamples); err != nil {
				return nil, fmt.Errorf("failed to unmarshal message examples: %v", err)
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

func (s *AgentService) CreateAgent(ctx context.Context, userID string, agentID string, data models.DirectAgentData) error {

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %v", err)
	}
	defer tx.Rollback()

	// First, create the character entry
	var characterID string

	var messageExamplesJSON []byte
	if len(data.MessageExamples) > 0 {
		var err error
		messageExamplesJSON, err = json.Marshal(data.MessageExamples)
		if err != nil {
			return fmt.Errorf("failed to marshal message examples: %v", err)
		}
	}

	characterQuery := `
        INSERT INTO characters (
            adjectives, bio, knowledge, lore, 
            general_style, chat_style, post_style,
            topics, post_examples, plugins, system_prompt,
            message_examples
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING id`

	err = tx.QueryRowContext(ctx, characterQuery,
		pq.Array(data.Adjectives),
		pq.Array(data.Bio),
		pq.Array(data.Knowledge),
		pq.Array(data.Lore),
		pq.Array(data.Style.All),
		pq.Array(data.Style.Chat),
		pq.Array(data.Style.Post),
		pq.Array(data.Topics),
		pq.Array(data.PostExamples),
		pq.Array(data.Plugins),
		data.System,
		messageExamplesJSON,
	).Scan(&characterID)

	if err != nil {
		return fmt.Errorf("failed to create character: %v", err)
	}

	// Create the main agent entry
	agentQuery := `
	 INSERT INTO agent_data (
		 id, user_id, name, clients, 
		 model_provider, voice_model, character_id
	 )
	 VALUES ($1, $2, $3, $4, $5, $6, $7)
	 RETURNING id`

	var insertedAgentID string
	err = tx.QueryRowContext(ctx, agentQuery,
		agentID,
		userID,
		data.Name,
		pq.Array(data.Clients),
		data.ModelProvider,
		"", // voice_model is empty for now
		characterID,
	).Scan(&insertedAgentID)

	if err != nil {
		return fmt.Errorf("failed to create agent: %v", err)
	}

	// Encrypt Twitter password
	encryptedPassword, err := s.encryptionService.Encrypt(data.Settings.TWITTER_PASSWORD)
	if err != nil {
		return fmt.Errorf("failed to encrypt Twitter password: %v", err)
	}

	twitterAuth := map[string]interface{}{
		"username": data.Settings.TWITTER_USERNAME,
		"password": encryptedPassword,
		"email":    data.Settings.TWITTER_EMAIL,
	}
	twitterAuthJSON, err := json.Marshal(twitterAuth)
	if err != nil {
		return fmt.Errorf("failed to marshal twitter auth: %v", err)
	}

	// Create agent auth entry for Twitter credentials
	authQuery := `
	 INSERT INTO agent_auth (
		 agent_id,
		 twitter
	 )
	 VALUES ($1, $2)`

	_, err = tx.ExecContext(ctx, authQuery,
		insertedAgentID,
		twitterAuthJSON,
	)
	if err != nil {
		return fmt.Errorf("failed to create agent auth: %v", err)
	}

	// Create agent background data
	backgroundQuery := `
	 INSERT INTO agent_background_data (
		 agent_id,
		 linked_in,
		 website
	 )
	 VALUES ($1, $2, $3)`

	_, err = tx.ExecContext(ctx, backgroundQuery,
		insertedAgentID,
		data.LinkedIn,
		data.Website,
	)
	if err != nil {
		return fmt.Errorf("failed to create agent background data: %v", err)
	}

	// Create behavior limits with intervals
	behaviorQuery := `
	 INSERT INTO agent_behavior_limits (
		 agent_id,
		 requires_post_approval,
		 requires_reply_approval,
		 requires_repost_approval,
		 requires_like_approval,
		 post_frequency,
		 reply_frequency,
		 repost_frequency,
		 like_frequency
	 )
	 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`

	postFrequencyJSON, err := json.Marshal(models.ActionFrequency{
		Min: data.BehaviorLimits.PostFrequency.Min,
		Max: data.BehaviorLimits.PostFrequency.Max,
	})
	if err != nil {
		return fmt.Errorf("failed to marshal post frequency: %v", err)
	}

	replyFrequencyJSON, err := json.Marshal(models.ActionFrequency{
		Min: 5,
		Max: 10,
	})
	if err != nil {
		return fmt.Errorf("failed to marshal reply frequency: %v", err)
	}

	repostFrequencyJSON, err := json.Marshal(models.ActionFrequency{
		Min: 15,
		Max: 25,
	})
	if err != nil {
		return fmt.Errorf("failed to marshal repost frequency: %v", err)
	}

	likeFrequencyJSON, err := json.Marshal(models.ActionFrequency{
		Min: 20,
		Max: 40,
	})
	if err != nil {
		return fmt.Errorf("failed to marshal like frequency: %v", err)
	}
	_, err = tx.ExecContext(ctx, behaviorQuery,
		insertedAgentID,
		true,
		true,
		true,
		true,
		postFrequencyJSON,
		replyFrequencyJSON,
		repostFrequencyJSON,
		likeFrequencyJSON,
	)
	if err != nil {
		return fmt.Errorf("failed to create behavior limits: %v", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %v", err)
	}

	return nil
}

func (s *AgentService) DeleteAgent(ctx context.Context, userID string, agentID string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %v", err)
	}
	defer tx.Rollback()

	var characterID string
	err = tx.QueryRowContext(ctx, `
		SELECT character_id 
		FROM agent_data 
		WHERE id = $1 AND user_id = $2`,
		agentID, userID,
	).Scan(&characterID)

	if err != nil {
		return fmt.Errorf("failed to get character ID: %v", err)
	}

	_, err = tx.ExecContext(ctx, `
		DELETE FROM agent_auth 
		WHERE agent_id = $1`,
		agentID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete agent auth: %v", err)
	}

	_, err = tx.ExecContext(ctx, `
		DELETE FROM agent_background_data 
		WHERE agent_id = $1`,
		agentID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete agent background data: %v", err)
	}

	_, err = tx.ExecContext(ctx, `
		DELETE FROM agent_behavior_limits 
		WHERE agent_id = $1`,
		agentID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete agent behavior limits: %v", err)
	}

	_, err = tx.ExecContext(ctx, `
		DELETE FROM agent_data 
		WHERE id = $1 AND user_id = $2`,
		agentID, userID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete agent data: %v", err)
	}

	_, err = tx.ExecContext(ctx, `
		DELETE FROM characters 
		WHERE id = $1`,
		characterID,
	)
	if err != nil {
		return fmt.Errorf("failed to delete character: %v", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("failed to commit transaction: %v", err)
	}

	return nil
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
            bg.linked_in,
            bg.website,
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
			&linkedIn,
			&website,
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

		agent.LinkedIn = linkedIn.String
		agent.Website = website.String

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
