import pg from 'pg';
import bcrypt from 'bcrypt';

const { Client } = pg;

const EMAIL = 'superadmin@sorsu.edu.ph';
// No built-in default: a known default password would let anyone who has
// read this public repository sign in as the administrator.
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD || PASSWORD.length < 12) {
  console.error('Set ADMIN_PASSWORD (at least 12 characters) before running this script.');
  process.exit(1);
}
const FIRST = 'Super';
const LAST = 'Admin';

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: true, // TLS with the server certificate verified
  });
  await client.connect();

  const hash = await bcrypt.hash(PASSWORD, 12);

  // upsert: if the email already exists, update it to admin + new password
  const res = await client.query(
    `INSERT INTO users (student_id, first_name, last_name, email, password_hash, role, is_active)
     VALUES (NULL, $1, $2, $3, $4, 'admin', true)
     ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'admin',
           is_active = true
     RETURNING id, email, role;`,
    [FIRST, LAST, EMAIL, hash],
  );

  console.log('Superadmin ready:', res.rows[0]);
  console.log('Login email:', EMAIL);
  console.log('Password: the value of ADMIN_PASSWORD (not printed).');
  await client.end();
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});
