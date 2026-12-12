// Value of an environment variable, or the fallback when it is unset OR
// empty (an empty string from an unset .env key must fall back too).
function envOrDefault(name: string, fallback: string): string {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

// Value of an environment variable, or the fallback only when it is unset
// (an empty string is kept, matching the `??` operator).
function env(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

function envInt(name: string, fallback: string): number {
  return Number.parseInt(env(name, fallback), 10);
}

export default () => ({
  port: envInt('PORT', '3000'),
  nodeEnv: env('NODE_ENV', 'development'),

  database: {
    host: env('DB_HOST', 'localhost'),
    port: envInt('DB_PORT', '5432'),
    username: env('DB_USERNAME', ''),
    password: env('DB_PASSWORD', ''),
    name: env('DB_NAME', 'rsms_db'),
  },

  jwt: {
    secret: env('JWT_SECRET', ''),
    expiresIn: env('JWT_EXPIRES_IN', '8h'),
  },

  bcrypt: {
    rounds: envInt('BCRYPT_ROUNDS', '12'),
  },

  anthropic: {
    apiKey: env('ANTHROPIC_API_KEY', ''),
    model: env('ANTHROPIC_MODEL', 'claude-haiku-4-5'),
  },

  google: {
    // Placeholder values keep passport-google-oauth20's strategy constructor
    // from throwing on boot when OAuth hasn't been configured yet — the
    // Google login button simply won't work until real credentials are set.
    clientId: envOrDefault('GOOGLE_CLIENT_ID', 'not-configured'),
    clientSecret: envOrDefault('GOOGLE_CLIENT_SECRET', 'not-configured'),
    callbackUrl: envOrDefault(
      'GOOGLE_CALLBACK_URL',
      'http://localhost:3000/api/v1/auth/google/callback',
    ),
  },

  asksorsuUrl: envOrDefault('ASKSORSU_URL', 'http://localhost:5175'),
});