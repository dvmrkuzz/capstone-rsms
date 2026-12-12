import type { INestApplication } from '@nestjs/common';
import type { Express } from 'express';

/**
 * Makes req.ip the real visitor's address when the API runs behind Render.
 *
 * Render passes each request through more than one proxy (its edge network
 * and its load balancer) before it reaches the app, and it puts the real
 * client address first in X-Forwarded-For. Trusting only one hop makes req.ip
 * the address of one of Render's own proxies, which can differ between
 * requests. The login rate limit then counts one visitor's attempts under
 * several proxy addresses (so the limit is rarely reached), or many visitors
 * under one shared address, and the audit log stores proxy addresses.
 *
 * Trusting the chain makes Express take the first X-Forwarded-For entry,
 * which is the address Render sets for the client. Locally, with no proxy and
 * no header, req.ip is simply the socket address.
 */
export function configureTrustProxy(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance() as Express;
  express.set('trust proxy', true);
}
