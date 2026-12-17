
CREATE TABLE IF NOT EXISTS portfolio_sections (
    section_key VARCHAR(50) PRIMARY KEY,
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT portfolio_sections_valid_key CHECK (
        section_key IN (
            'home',
            'about',
            'research',
            'education',
            'skills',
            'writing'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_portfolio_sections_updated_at
ON portfolio_sections (updated_at DESC);
