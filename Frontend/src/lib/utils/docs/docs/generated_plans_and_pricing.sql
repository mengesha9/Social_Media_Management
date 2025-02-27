
-- Get page ID
DO $$ 
DECLARE
    target_page_id bigint;
    section_id bigint;
    block_section_id bigint;
BEGIN
    SELECT id INTO target_page_id FROM pages WHERE slug = 'plans-and-pricing';
    DELETE FROM sections WHERE page_id = target_page_id;
    

    -- Create block section 1
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 1)
    RETURNING id INTO block_section_id;
    

    -- Create heading section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'heading', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-1'::content_type,
        '{"text": "Agents by Squib", "format": "markdown", "slug": "agents-by-squib"}'::jsonb,
        1
    );
    

    -- Create block section 2
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 2)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-2'::content_type,
        '{"text": "Features", "format": "markdown", "slug": "features"}'::jsonb,
        2
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Automated Social Media Engagement**", "format": "markdown"}'::jsonb,
        3
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "AI Agents that autonomously post, comment, and interact across platforms.", "format": "markdown"}'::jsonb,
        4
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Lead Generation**", "format": "markdown"}'::jsonb,
        5
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "Funnel key customer data from social media to optimize outreach.", "format": "markdown"}'::jsonb,
        6
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Brand Cloning**", "format": "markdown"}'::jsonb,
        7
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "Maintain your brand''s voice, tone, and style for automated growth.", "format": "markdown"}'::jsonb,
        8
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Competitor Intelligence**", "format": "markdown"}'::jsonb,
        9
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "Analyze competitor strategies and track emerging trends.", "format": "markdown"}'::jsonb,
        10
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Advanced Analytics**", "format": "markdown"}'::jsonb,
        11
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "Get insights on engagement, sentiment, and conversions.", "format": "markdown"}'::jsonb,
        12
    );
    

    -- Create block section 3
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 3)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-2'::content_type,
        '{"text": "Pricing", "format": "markdown", "slug": "pricing"}'::jsonb,
        13
    );
    

    -- Create block section 4
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 4)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-3'::content_type,
        '{"text": "Basic", "format": "markdown", "slug": "basic"}'::jsonb,
        14
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**$17/hr** (capped at 40 hours per week)", "format": "markdown"}'::jsonb,
        15
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "For testing the power of agents.", "format": "markdown"}'::jsonb,
        16
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Access to one agent", "format": "markdown"}'::jsonb,
        17
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Works on any platform", "format": "markdown"}'::jsonb,
        18
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Fast support", "format": "markdown"}'::jsonb,
        19
    );
    

    -- Create block section 5
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 5)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-3'::content_type,
        '{"text": "Growth", "format": "markdown", "slug": "growth"}'::jsonb,
        20
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**$2000/month**", "format": "markdown"}'::jsonb,
        21
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "Best for small-to-medium teams scaling up.", "format": "markdown"}'::jsonb,
        22
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Access to one agent", "format": "markdown"}'::jsonb,
        23
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 24/7 unlimited usage", "format": "markdown"}'::jsonb,
        24
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Advanced analytics", "format": "markdown"}'::jsonb,
        25
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Slack Connect priority support", "format": "markdown"}'::jsonb,
        26
    );
    

    -- Create block section 6
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 6)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-3'::content_type,
        '{"text": "Enterprise", "format": "markdown", "slug": "enterprise"}'::jsonb,
        27
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "**Custom Pricing**", "format": "markdown"}'::jsonb,
        28
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "For large-scale teams with custom needs.", "format": "markdown"}'::jsonb,
        29
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Unlimited agents", "format": "markdown"}'::jsonb,
        30
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 24/7 unlimited usage", "format": "markdown"}'::jsonb,
        31
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 SSO login", "format": "markdown"}'::jsonb,
        32
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Enterprise-level analytics", "format": "markdown"}'::jsonb,
        33
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'paragraph'::content_type,
        '{"text": "\u2705 Dedicated account manager", "format": "markdown"}'::jsonb,
        34
    );
    

    -- Create block section 7
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', 7)
    RETURNING id INTO block_section_id;
    

    -- Create content section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, 'content', 1)
    RETURNING id INTO section_id;
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'text'::content_block_type,
        'header-2'::content_type,
        '{"text": "FAQ", "format": "markdown", "slug": "faq"}'::jsonb,
        35
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "What is Squib?", "answer": "Squib is an AI-driven platform that automates social media engagement, lead generation, and data intelligence. It streamlines outreach, optimizes engagement strategies, and provides real-time insights to drive growth and efficiency."}'::jsonb,
        36
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "Can I control the agent''s actions?", "answer": "Yes! You can approve, revise, or reject posts before they go live, ensuring full control over your brand''s messaging."}'::jsonb,
        37
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "What types of agents do you offer?", "answer": "Social Media Agents (X, Instagram, LinkedIn, Facebook, Discord, Reddit) for automated engagement, Lead Generation Agents to funnel customer data and optimize outreach, and Data Intelligence Agents for competitor analysis and market insights."}'::jsonb,
        38
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "How does pricing work?", "answer": "We offer two pricing tiers based on your business needs, hourly or monthly. For the hourly plan, each agent is billed $17 per hour and capped at 40 hours per week. For the monthly plan, each agent is priced individually at $2k per month and unlocked to run 24/7. Each plan is designed so you can scale your agent count based on your needs."}'::jsonb,
        39
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "How can I track my agents?", "answer": "Squib provides performance dashboards with engagement metrics, audience insights, and sentiment analysis."}'::jsonb,
        40
    );
    

    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        'FAQ'::content_block_type,
        'FAQ'::content_type,
        '{"question": "What kind of support do you offer?", "answer": "We provide priority support via email, integration onboarding, and detailed knowledge resources."}'::jsonb,
        41
    );
    
END $$;