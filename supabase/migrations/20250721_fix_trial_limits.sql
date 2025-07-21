-- Fix trial user limits to match standard plan limits
UPDATE users 
SET 
    agent_limit = 3,
    concurrent_agent_limit = 1
WHERE plan = 'trial';

-- Also fix any standard plan users who might have wrong limits
UPDATE users 
SET 
    agent_limit = 3,
    concurrent_agent_limit = 1
WHERE plan = 'standard';

-- Ensure free users have correct limits
UPDATE users 
SET 
    agent_limit = 1,
    concurrent_agent_limit = 0
WHERE plan = 'free';

-- Pro users should have correct base limits (they can buy more)
UPDATE users 
SET 
    agent_limit = 10,
    concurrent_agent_limit = GREATEST(concurrent_agent_limit, 1)
WHERE plan = 'pro';