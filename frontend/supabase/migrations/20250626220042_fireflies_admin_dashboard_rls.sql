-- Row Level Security (RLS) Policies for Fireflies Admin Dashboard

-- Enable RLS on all tables
ALTER TABLE "fireflies_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_conversations_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_analytics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "meetings" ENABLE ROW LEVEL SECURITY;

-- Policies for fireflies_users table
-- Admin users can see all users, regular users can only see themselves
CREATE POLICY "Admin can view all fireflies users" ON "fireflies_users"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own fireflies profile" ON "fireflies_users"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert fireflies users" ON "fireflies_users"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update fireflies users" ON "fireflies_users"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can update their own fireflies profile" ON "fireflies_users"
    FOR UPDATE 
    USING (user_id = auth.jwt() ->> 'sub')
    WITH CHECK (user_id = auth.jwt() ->> 'sub');

-- Policies for user_conversations_daily table
-- Admin users can see all data, regular users can only see their own data
CREATE POLICY "Admin can view all user conversations" ON "user_conversations_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own conversation data" ON "user_conversations_daily"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert user conversation data" ON "user_conversations_daily"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update user conversation data" ON "user_conversations_daily"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Policies for team_analytics_daily table
-- Admin users can see all data, regular users can see team aggregated data (no personal info exposed)
CREATE POLICY "Admin can view all team analytics" ON "team_analytics_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view team analytics" ON "team_analytics_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Admin can insert team analytics" ON "team_analytics_daily"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update team analytics" ON "team_analytics_daily"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Policies for meetings table
-- Admin users can see all meetings, regular users can only see their own meetings
CREATE POLICY "Admin can view all meetings" ON "meetings"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own meetings" ON "meetings"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert meetings" ON "meetings"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update meetings" ON "meetings"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Additional security: Create a function to check if user is admin
CREATE OR REPLACE FUNCTION is_fireflies_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "fireflies_users" 
        WHERE user_id = auth.jwt() ->> 'sub' 
        AND is_admin = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "fireflies_users" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "user_conversations_daily" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "team_analytics_daily" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "meetings" TO authenticated;

-- Additional indexes for RLS performance
CREATE INDEX "idx_fireflies_users_user_id_admin" ON "fireflies_users"("user_id", "is_admin");

-- Comments for RLS policies
COMMENT ON POLICY "Admin can view all fireflies users" ON "fireflies_users" IS 'Admin users can view all fireflies user profiles';
COMMENT ON POLICY "Users can view their own fireflies profile" ON "fireflies_users" IS 'Regular users can only view their own profile';
COMMENT ON POLICY "Admin can view all user conversations" ON "user_conversations_daily" IS 'Admin users can view all user conversation analytics';
COMMENT ON POLICY "Users can view their own conversation data" ON "user_conversations_daily" IS 'Users can only view their own conversation analytics';
COMMENT ON POLICY "Users can view team analytics" ON "team_analytics_daily" IS 'All authenticated users can view aggregated team analytics';
COMMENT ON POLICY "Admin can view all meetings" ON "meetings" IS 'Admin users can view all meeting records';
COMMENT ON POLICY "Users can view their own meetings" ON "meetings" IS 'Users can only view their own meeting records';
