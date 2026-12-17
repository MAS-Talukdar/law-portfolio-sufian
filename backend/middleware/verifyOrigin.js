
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getAllowedOrigins() {
  return (process.env.FRONTEND_URL || '')
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function verifyOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get('Origin');

  // Unsafe browser requests must provide an Origin header.
  if (!origin) {
    return res.status(403).json({
      success: false,
      message: 'Request origin could not be verified.'
    });
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const allowedOrigins = getAllowedOrigins();

  if (!allowedOrigins.includes(normalizedOrigin)) {
    return res.status(403).json({
      success: false,
      message: 'Request from this origin is not permitted.'
    });
  }

  return next();
}
