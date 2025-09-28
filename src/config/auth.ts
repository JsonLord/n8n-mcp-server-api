import { randomBytes } from 'crypto';

/**
 * Retrieves the authentication token based on a specific order of precedence:
 * 1. Command-line argument (`--auth-token`)
 * 2. Environment variable (`AUTH_TOKEN`)
 * 3. Auto-generated random token (fallback)
 *
 * @returns The resolved authentication token.
 */
export function getAuthToken(): string {
  const argv = process.argv.slice(2);
  const tokenArgIndex = argv.indexOf('--auth-token');
  const cliToken = tokenArgIndex !== -1 ? argv[tokenArgIndex + 1] : undefined;

  return cliToken || process.env.AUTH_TOKEN || randomBytes(32).toString('hex');
}

/**
 * Logs a message to the console indicating how the auth token was obtained.
 *
 * @param authToken - The authentication token being used.
 */
export function logTokenSource(authToken: string): void {
  const argv = process.argv.slice(2);
  const tokenArgIndex = argv.indexOf('--auth-token');
  const cliToken = tokenArgIndex !== -1 ? argv[tokenArgIndex + 1] : undefined;

  if (!cliToken && !process.env.AUTH_TOKEN) {
    console.error(`No token provided. Generated a new one: ${authToken}`);
    console.error(`Use this in your Authorization header: Bearer ${authToken}`);
  } else {
    console.error('Using provided auth token.');
  }
}

/**
 * Authenticates an incoming request by validating the provided bearer token.
 * The token is expected to be in `request.params._meta.authToken`.
 *
 * @param request - The incoming MCP request object (typed as `any` to bypass strict SDK types).
 * @param serverAuthToken - The server's authentication token.
 * @returns `true` if the token is valid, otherwise `false`.
 */
export function authenticateRequest(
  request: any,
  serverAuthToken: string,
): boolean {
  const authHeader = request.params?._meta?.authToken;
  if (!authHeader) {
    return false; // A token is required.
  }

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : authHeader;
  return token === serverAuthToken;
}