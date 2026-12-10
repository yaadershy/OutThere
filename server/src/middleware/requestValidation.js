import { HttpError } from '../utils/HttpError.js';

export function validateBody(schema, { allowEmpty = false } = {}) {
  return (request, _response, next) => {
    const contentLength = request.get('Content-Length');
    const empty = allowEmpty && request.body === undefined &&
      !request.get('Transfer-Encoding') && (!contentLength || contentLength === '0');
    if (!empty && !request.is('application/json')) {
      return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send an application/json request body.'));
    }
    const result = schema.safeParse(empty ? {} : request.body);
    if (!result.success) {
      return next(new HttpError(400, 'INVALID_INPUT', 'Check the request fields and try again.'));
    }
    request.validatedBody = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.query);
    if (!result.success) {
      return next(new HttpError(400, 'INVALID_INPUT', 'Check the query parameters and try again.'));
    }
    request.validatedQuery = result.data;
    return next();
  };
}

export function requireTrustedOrigin(origin) {
  return (request, _response, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method) || request.get('Origin') === origin) {
      return next();
    }
    return next(new HttpError(403, 'UNTRUSTED_ORIGIN', 'This request must originate from OutThere.'));
  };
}
