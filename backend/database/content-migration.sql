
CREATE TABLE IF NOT EXISTS portfolio_content (
    id BIGSERIAL PRIMARY KEY,

    content_type VARCHAR(30) NOT NULL
        CHECK (
            content_type IN (
                'case-review',
                'publication',
                'article',
                'education',
                'research'
            )
        ),

    title VARCHAR(220) NOT NULL,
    slug VARCHAR(240) NOT NULL,
    excerpt VARCHAR(500) NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    status VARCHAR(12) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published')),

    published_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (content_type, slug)
);

CREATE INDEX IF NOT EXISTS portfolio_content_public_idx
ON portfolio_content(content_type, status, published_at DESC);

CREATE INDEX IF NOT EXISTS portfolio_content_updated_idx
ON portfolio_content(updated_at DESC);
