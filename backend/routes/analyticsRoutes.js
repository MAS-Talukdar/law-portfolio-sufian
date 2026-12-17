
import express from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many tracking requests.'
  }
});

const allowedPeriods = [7, 30, 90, 365];

function getPeriod(value) {
  const days = Number(value || 30);
  return allowedPeriods.includes(days) ? days : 30;
}

function getDevice(userAgent = '') {
  if (/tablet|ipad/i.test(userAgent)) return 'Tablet';
  if (/mobile|android|iphone/i.test(userAgent)) return 'Mobile';
  return 'Desktop';
}

function getBrowser(userAgent = '') {
  if (/edg\//i.test(userAgent)) return 'Edge';
  if (/opr\/|opera/i.test(userAgent)) return 'Opera';
  if (/chrome|chromium/i.test(userAgent) && !/edg\//i.test(userAgent)) {
    return 'Chrome';
  }
  if (/firefox/i.test(userAgent)) return 'Firefox';
  if (/safari/i.test(userAgent) && !/chrome|chromium/i.test(userAgent)) {
    return 'Safari';
  }
  return 'Other';
}

function getOperatingSystem(userAgent = '') {
  if (/windows/i.test(userAgent)) return 'Windows';
  if (/android/i.test(userAgent)) return 'Android';
  if (/iphone|ipad|ios/i.test(userAgent)) return 'iOS';
  if (/macintosh|mac os/i.test(userAgent)) return 'macOS';
  if (/linux/i.test(userAgent)) return 'Linux';
  return 'Other';
}

function validVisitorId(value) {
  return typeof value === 'string' &&
    /^[a-zA-Z0-9-]{16,128}$/.test(value);
}

function validPagePath(value) {
  return typeof value === 'string' &&
    value.startsWith('/') &&
    value.length <= 500 &&
    !value.startsWith('//');
}

// PUBLIC: record a page visit
router.post('/track', trackingLimiter, async (req, res) => {
  try {
    const visitorId = req.body?.visitor_id;
    const pagePath = req.body?.page_path;

    if (!validVisitorId(visitorId) || !validPagePath(pagePath)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visitor tracking data.'
      });
    }

    const userAgent = String(req.get('user-agent') || '').slice(0, 1000);
    const rawReferrer = String(req.body?.referrer || '').slice(0, 2000);

    let referrer = null;

    if (rawReferrer) {
      try {
        const parsed = new URL(rawReferrer);

        if (['http:', 'https:'].includes(parsed.protocol)) {
          referrer = parsed.origin.slice(0, 500);
        }
      } catch {
        referrer = null;
      }
    }

    const ipAddress = req.ip || null;

    await pool.query(
      `INSERT INTO visitor_events (
        visitor_id,
        ip_address,
        page_path,
        referrer,
        device_type,
        browser,
        operating_system,
        user_agent
      )
      VALUES ($1, $2::inet, $3, $4, $5, $6, $7, $8)`,
      [
        visitorId,
        ipAddress,
        pagePath,
        referrer,
        getDevice(userAgent),
        getBrowser(userAgent),
        getOperatingSystem(userAgent),
        userAgent
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Visitor event recorded.'
    });
  } catch (error) {
    console.error('Visitor tracking error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to record visitor event.'
    });
  }
});

// All following endpoints require Admin.
router.use(requireAdmin);

// ADMIN: analytics summary
router.get('/admin/summary', async (req, res) => {
  try {
    const days = getPeriod(req.query.days);

    const [
      totals,
      dailyTraffic,
      popularPages,
      trafficSources,
      devices,
      browsers,
      operatingSystems,
      recentActivity
    ] = await Promise.all([
      pool.query(
        `SELECT
          COUNT(*)::INTEGER AS page_views,
          COUNT(DISTINCT visitor_id)::INTEGER AS unique_visitors,
          COUNT(DISTINCT ip_address)::INTEGER AS distinct_ips,
          COUNT(DISTINCT visitor_id) FILTER (
            WHERE visited_at >= NOW() - INTERVAL '15 minutes'
          )::INTEGER AS active_visitors
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')`,
        [days]
      ),

      pool.query(
        `SELECT
          dates.day::DATE AS date,
          COUNT(events.id)::INTEGER AS page_views,
          COUNT(DISTINCT events.visitor_id)::INTEGER AS visitors
        FROM generate_series(
          CURRENT_DATE - ($1::INTEGER - 1),
          CURRENT_DATE,
          INTERVAL '1 day'
        ) AS dates(day)
        LEFT JOIN visitor_events events
          ON events.visited_at >= dates.day
         AND events.visited_at < dates.day + INTERVAL '1 day'
        GROUP BY dates.day
        ORDER BY dates.day`,
        [days]
      ),

      pool.query(
        `SELECT
          page_path,
          COUNT(*)::INTEGER AS page_views,
          COUNT(DISTINCT visitor_id)::INTEGER AS visitors
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        GROUP BY page_path
        ORDER BY page_views DESC
        LIMIT 10`,
        [days]
      ),

      pool.query(
        `SELECT
          COALESCE(referrer, 'Direct') AS source,
          COUNT(*)::INTEGER AS visits
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        GROUP BY referrer
        ORDER BY visits DESC
        LIMIT 10`,
        [days]
      ),

      pool.query(
        `SELECT
          COALESCE(device_type, 'Unknown') AS device,
          COUNT(*)::INTEGER AS visits
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        GROUP BY device_type
        ORDER BY visits DESC`,
        [days]
      ),

      pool.query(
        `SELECT
          COALESCE(browser, 'Unknown') AS browser,
          COUNT(*)::INTEGER AS visits
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        GROUP BY browser
        ORDER BY visits DESC`,
        [days]
      ),

      pool.query(
        `SELECT
          COALESCE(operating_system, 'Unknown') AS operating_system,
          COUNT(*)::INTEGER AS visits
        FROM visitor_events
        WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        GROUP BY operating_system
        ORDER BY visits DESC`,
        [days]
      ),

      pool.query(
        `SELECT
          id,
          visitor_id,
          host(ip_address) AS ip_address,
          country,
          city,
          page_path,
          referrer,
          device_type,
          browser,
          operating_system,
          visited_at
        FROM visitor_events
        WHERE visited_at >= NOW() - INTERVAL '24 hours'
        ORDER BY visited_at DESC
        LIMIT 15`
      )
    ]);

    const total = totals.rows[0];

    return res.json({
      success: true,
      period_days: days,
      metrics: {
        total_visitors: Number(total.unique_visitors || 0),
        unique_visitors: Number(total.unique_visitors || 0),
        page_views: Number(total.page_views || 0),
        active_visitors: Number(total.active_visitors || 0),
        distinct_ips: Number(total.distinct_ips || 0)
      },
      daily_traffic: dailyTraffic.rows,
      popular_pages: popularPages.rows,
      traffic_sources: trafficSources.rows,
      devices: devices.rows,
      browsers: browsers.rows,
      operating_systems: operatingSystems.rows,
      recent_activity: recentActivity.rows
    });
  } catch (error) {
    console.error('Analytics summary error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to load analytics summary.'
    });
  }
});

// ADMIN: visitor history with search
router.get('/admin/visitors', async (req, res) => {
  try {
    const days = getPeriod(req.query.days);
    const search = String(req.query.search || '').trim().slice(0, 150);

    const result = await pool.query(
      `SELECT
        id,
        visitor_id,
        host(ip_address) AS ip_address,
        country,
        city,
        page_path,
        referrer,
        device_type,
        browser,
        operating_system,
        visited_at
      FROM visitor_events
      WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
        AND (
          $2 = ''
          OR host(ip_address) ILIKE '%' || $2 || '%'
          OR COALESCE(country, '') ILIKE '%' || $2 || '%'
          OR COALESCE(city, '') ILIKE '%' || $2 || '%'
          OR page_path ILIKE '%' || $2 || '%'
          OR COALESCE(browser, '') ILIKE '%' || $2 || '%'
          OR COALESCE(device_type, '') ILIKE '%' || $2 || '%'
        )
      ORDER BY visited_at DESC
      LIMIT 500`,
      [days, search]
    );

    return res.json({
      success: true,
      visitors: result.rows,
      count: result.rows.length,
      period_days: days
    });
  } catch (error) {
    console.error('Visitor history error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to load visitor history.'
    });
  }
});

// ADMIN: export visitor records
router.get('/admin/export', async (req, res) => {
  try {
    const days = getPeriod(req.query.days);

    const result = await pool.query(
      `SELECT
        host(ip_address) AS ip_address,
        country,
        city,
        page_path,
        device_type,
        browser,
        operating_system,
        referrer,
        visited_at
      FROM visitor_events
      WHERE visited_at >= NOW() - ($1::INTEGER * INTERVAL '1 day')
      ORDER BY visited_at DESC
      LIMIT 10000`,
      [days]
    );

    return res.json({
      success: true,
      visitors: result.rows,
      count: result.rows.length,
      period_days: days
    });
  } catch (error) {
    console.error('Visitor export error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to export visitor records.'
    });
  }
});

export default router;
