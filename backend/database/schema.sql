
-- =====================================================
-- LEGAL PORTFOLIO DATABASE SCHEMA
-- PostgreSQL / Neon
-- =====================================================

-- 1. ADMIN USERS
-- Only one administrator is permitted.

CREATE TABLE IF NOT EXISTS admin_users (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 2. WEBSITE CONTENT
-- Stores editable sections of the public website.

CREATE TABLE IF NOT EXISTS site_content (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    content_key VARCHAR(150) NOT NULL UNIQUE,
    title VARCHAR(255),
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 3. CASE REVIEWS

CREATE TABLE IF NOT EXISTS case_reviews (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    slug VARCHAR(255) UNIQUE,
    case_title VARCHAR(500) NOT NULL,
    case_number VARCHAR(150),
    citation VARCHAR(255),

    petitioner VARCHAR(500),
    respondent VARCHAR(500),

    court VARCHAR(255),
    decision_date DATE,
    decision_year SMALLINT,

    legal_subject VARCHAR(255),
    legal_topics TEXT[] NOT NULL DEFAULT '{}',
    legislation TEXT[] NOT NULL DEFAULT '{}',

    case_summary TEXT,
    judgment_extracts TEXT,
    legal_analysis TEXT,

    pdf_url TEXT,
    source_url TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'archived')),

    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INTEGER NOT NULL DEFAULT 0,

    published_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 4. PUBLICATIONS

CREATE TABLE IF NOT EXISTS publications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    slug VARCHAR(255) UNIQUE,
    title VARCHAR(500) NOT NULL,

    publication_type VARCHAR(100),
    journal_name VARCHAR(255),
    publication_year SMALLINT,

    authors TEXT[] NOT NULL DEFAULT '{}',
    publisher VARCHAR(255),

    description TEXT,
    abstract TEXT,
    keywords TEXT[] NOT NULL DEFAULT '{}',

    doi VARCHAR(255),
    isbn VARCHAR(50),
    issn VARCHAR(50),

    external_url TEXT,
    pdf_url TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'archived')),

    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INTEGER NOT NULL DEFAULT 0,

    published_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 5. WRITING ARTICLES

CREATE TABLE IF NOT EXISTS writing_articles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    slug VARCHAR(255) NOT NULL UNIQUE,
    title VARCHAR(500) NOT NULL,

    category VARCHAR(100),
    excerpt TEXT,
    body TEXT,

    cover_image_url TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}',

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'archived')),

    published_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 6. CONTACT MESSAGES

CREATE TABLE IF NOT EXISTS contact_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sender_name VARCHAR(150) NOT NULL,
    sender_email VARCHAR(255) NOT NULL,
    subject VARCHAR(255),
    message TEXT NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'unread'
        CHECK (status IN ('unread', 'read', 'archived')),

    admin_note TEXT,
    read_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 7. VISITOR EVENTS
-- IP addresses are retained for a maximum intended period
-- of 180 days. A scheduled cleanup process will be added.

CREATE TABLE IF NOT EXISTS visitor_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    visitor_id VARCHAR(128) NOT NULL,
    ip_address INET,

    country VARCHAR(100),
    city VARCHAR(100),

    page_path TEXT NOT NULL,
    referrer TEXT,

    device_type VARCHAR(50),
    browser VARCHAR(100),
    operating_system VARCHAR(100),

    user_agent TEXT,

    visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 8. MEDIA ASSETS

CREATE TABLE IF NOT EXISTS media_assets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    file_name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255),
    file_url TEXT NOT NULL,

    mime_type VARCHAR(150),
    file_size BIGINT,

    storage_provider VARCHAR(100),
    storage_public_id TEXT,

    alt_text VARCHAR(500),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 9. ADMIN ACTIVITY LOGS

CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    admin_id SMALLINT REFERENCES admin_users(id)
        ON DELETE SET NULL,

    action VARCHAR(150) NOT NULL,
    entity_type VARCHAR(100),
    entity_id BIGINT,

    details JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_case_reviews_status
ON case_reviews(status);

CREATE INDEX IF NOT EXISTS idx_case_reviews_year
ON case_reviews(decision_year);

CREATE INDEX IF NOT EXISTS idx_case_reviews_featured
ON case_reviews(is_featured);

CREATE INDEX IF NOT EXISTS idx_publications_status
ON publications(status);

CREATE INDEX IF NOT EXISTS idx_publications_year
ON publications(publication_year);

CREATE INDEX IF NOT EXISTS idx_writing_articles_status
ON writing_articles(status);

CREATE INDEX IF NOT EXISTS idx_writing_articles_category
ON writing_articles(category);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status
ON contact_messages(status);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created
ON contact_messages(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_visitor_events_visited
ON visitor_events(visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_visitor_events_visitor
ON visitor_events(visitor_id);

CREATE INDEX IF NOT EXISTS idx_visitor_events_ip
ON visitor_events(ip_address);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created
ON admin_activity_logs(created_at DESC);


-- =====================================================
-- AUTOMATIC UPDATED_AT FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- =====================================================
-- UPDATED_AT TRIGGERS
-- =====================================================

DROP TRIGGER IF EXISTS trigger_admin_users_updated
ON admin_users;

CREATE TRIGGER trigger_admin_users_updated
BEFORE UPDATE ON admin_users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


DROP TRIGGER IF EXISTS trigger_site_content_updated
ON site_content;

CREATE TRIGGER trigger_site_content_updated
BEFORE UPDATE ON site_content
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


DROP TRIGGER IF EXISTS trigger_case_reviews_updated
ON case_reviews;

CREATE TRIGGER trigger_case_reviews_updated
BEFORE UPDATE ON case_reviews
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


DROP TRIGGER IF EXISTS trigger_publications_updated
ON publications;

CREATE TRIGGER trigger_publications_updated
BEFORE UPDATE ON publications
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


DROP TRIGGER IF EXISTS trigger_writing_articles_updated
ON writing_articles;

CREATE TRIGGER trigger_writing_articles_updated
BEFORE UPDATE ON writing_articles
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


-- =====================================================
-- END OF SCHEMA
-- =====================================================
