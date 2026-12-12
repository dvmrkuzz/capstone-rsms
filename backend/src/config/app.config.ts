// Value of an environment variable, or the fallback when it is unset OR
// empty (an empty string from an unset .env key must fall back too).
function envOrDefault(name: string, fallback: string): string {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

export default () => ({
  port: Number.parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? '',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME ?? 'rsms_db',
  },

  jwt: {
    secret: process.env.JWT_SECRET ?? '',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  },

  bcrypt: {
    rounds: Number.parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10),
  },

  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY ?? '',
    model: process.env.ANTHROPIC_MODEL ?? 'claude-haiku-4-5',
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