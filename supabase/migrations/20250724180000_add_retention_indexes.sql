-- Add indexes for retention email performance
CREATE INDEX idx_retention_emails_user_id_email_type ON retention_emails(user_id, email_type);
CREATE INDEX idx_retention_emails_sent_at ON retention_emails(sent_at);

-- Add indexes for notification preferences
CREATE INDEX idx_notification_preferences_user_agent_type ON notification_preferences(user_id, agent_id, type);
CREATE INDEX idx_notification_preferences_enabled ON notification_preferences(enabled) WHERE enabled = true;

-- Add indexes for sent notifications
CREATE INDEX idx_sent_notifications_user_agent_type ON sent_notifications(user_id, agent_id, type);

-- Add indexes for user queries
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_plan ON users(plan) WHERE plan != 'free';
CREATE INDEX idx_users_trial_ends_at ON users(trial_ends_at) WHERE trial_ends_at IS NOT NULL;

-- Add indexes for agent queries  
CREATE INDEX idx_agents_user_id_status ON agents.agents(user_id, status);
-- CREATE INDEX idx_agents_is_draft ON agents.agents(is_draft) WHERE is_draft = true; -- Column doesn't exist yet
CREATE INDEX idx_agents_created_at ON agents.agents(created_at);

-- Add indexes for actions queries
CREATE INDEX idx_actions_agent_id_status ON actions(agent_id, status);
CREATE INDEX idx_actions_created_at ON actions(created_at);
CREATE INDEX idx_actions_status ON actions(status) WHERE status = 'approved';