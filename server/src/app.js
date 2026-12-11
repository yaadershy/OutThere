import express from 'express';
import cookieParser from 'cookie-parser';
import { extname, join } from 'node:path';
import { createAuthentication } from './middleware/authentication.js';
import { handleError, notFound } from './middleware/errors.js';
import { requireTrustedOrigin } from './middleware/requestValidation.js';
import { createApiRouter } from './routes/apiRouter.js';

export function createApp({ clientDirectory, checkDatabase, authConfig } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const imageSources = authConfig?.secure === false ? "'self' data: https: http:" : "'self' data: https:";
  app.use((_request, response, next) => {
    response.set({
      'Content-Security-Policy': `default-src 'self'; img-src ${imageSources}; style-src 'self' 'unsafe-inline'; script-src 'self'`,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
  });

  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  if (authConfig) {
    app.set('trust proxy', authConfig.trustedProxies || false);
    app.use('/api', requireTrustedOrigin(authConfig.origin), cookieParser());
  }
  app.use('/api', express.json({ limit: '32kb' }));
  const authentication = authConfig ? createAuthentication(authConfig) : undefined;
  app.use('/api/v1', createApiRouter({ checkDatabase, authentication }));
  app.use('/api', notFound);

  if (clientDirectory) {
    app.use(express.static(clientDirectory));
    app.get('/{*path}', (request, response, next) => {
      if (extname(request.path) || !request.accepts('html')) return next();
      return response.sendFile(join(clientDirectory, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(handleError);
  return app;
}
