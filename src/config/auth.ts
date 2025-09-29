import type { Request, Response, NextFunction } from 'express';

/**
 * Express middleware to enforce bearer token authentication.
 *
 * It checks for a valid bearer token in the `Authorization` header
 * against the `AUTH_TOKEN` environment variable.
 *
 * @param req - The Express request object.
 * @param res - The Express response object.
 * @param next - The Express next middleware function.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authToken = process.env.AUTH_TOKEN;

  // AUTH_TOKEN is required, so this check is for safety.
  // The environment loader should ensure it's set.
  if (!authToken) {
    console.error('FATAL: AUTH_TOKEN is not defined in the environment.');
    return res.status(500).json({ error: 'Server authentication is not configured.' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Bearer token is required.' });
  }

  const token = authHeader.substring(7); // "Bearer ".length
  if (token !== authToken) {
    return res.status(403).json({ error: 'Forbidden: Invalid authentication token.' });
  }

  next();
}