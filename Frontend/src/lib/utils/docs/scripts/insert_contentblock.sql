-- Clear existing content blocks
TRUNCATE content_blocks;

-- Reset the sequence
ALTER SEQUENCE content_blocks_id_seq RESTART WITH 1;

-- Insert content blocks
INSERT INTO content_blocks (
    section_id,
    type,
    content_type,
    content,
    position
)
VALUES
    -- Introduction section
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'heading' AND position = 1),
        'text',
        'header-1',
        '{"format": "markdown", "text": "Introduction", "slug": "introduction"}'::jsonb,
        1
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'heading' AND position = 1),
        'text',
        'paragraph',
        '{"format": "markdown", "text": "Build your next agent with evals, observability, and replays"}'::jsonb,
        2
    ),

    -- Positive message section
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'positive-message' AND position = 2),
        'text',
        'paragraph',
        '{"format": "markdown", "text": "Give us a star on GitHub if you find AgentOps helpful (you may be our 3,000th 😊)"}'::jsonb,
        2
    ),

    -- Content section with icon
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 1),
        'icon',
        'icon',
        '{"iconName": "circle-stack"}'::jsonb,
        1
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 1),
        'text',
        'header-4',
        '{"format": "markdown", "text": "Terminal CAN''T...", "slug": "terminal-cant"}'::jsonb,
        2
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 1),
        'list',
        'list',
        '{"ordered": false, "items": [{"content": "Track agents across executions"}, {"content": "Parse out LLM completions from output logs"}, {"content": "Give you insight into what your agents did"}]}'::jsonb,
        3
    ),

    -- AgentOps features section
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 2),
        'text',
        'header-4',
        '{"format": "markdown", "text": "AgentOps does it all and more...", "slug": "agentops-does-it-all-and-more"}'::jsonb,
        1
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 2),
        'list',
        'list',
        '{"ordered": false, "items": [{"content": "Record LLM prompts, completions, & timestamps"}, {"content": "Log events, calls, and any other agent activity"}, {"content": "Link agent errors back to their causal event"}]}'::jsonb,
        2
    ),

    -- Dashboard section
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 3),
        'text',
        'header-2',
        '{"format": "markdown", "text": "The AgentOps Dashboard", "slug": "the-agentops-dashboard"}'::jsonb,
        1
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 3),
        'text',
        'paragraph',
        '{"format": "markdown", "text": "With just two lines of code, you can free yourself from the chains of the terminal and, instead, visualize your agents'' behavior in your AgentOps Dashboard. After setting up AgentOps, each execution of your program is recorded as a session and the above data is automatically recorded for you."}'::jsonb,
        2
    ),
    (
        (SELECT id FROM sections WHERE page_id = 1 AND type = 'content' AND position = 3),
        'FAQ',
        'FAQ',
        '{"question": "What is AgentOps?", "answer": "With just two lines of code, you can free yourself from the chains of the terminal and, instead, visualize your agents'' behavior in your AgentOps Dashboard. After setting up AgentOps, each execution of your program is recorded as a session and the above data is automatically recorded for you."}'::jsonb,
        3
    );

-- Verify the inserts
SELECT * FROM content_blocks;