import { HttpError } from '../utils/HttpError.js';

export function notFound(_request, _response, next) {
  next(new HttpError(404, 'NOT_FOUND', 'The requested route does not exist.'));
}

export function handleError(error, _request, response, next) {
  if (response.headersSent) return next(error);

  if (error instanceof HttpError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Send a valid JSON request body.' },
    });
  }

  if ((error instanceof URIError && error.status === 400) || error.type === 'request.size.invalid') {
    return response.status(400).json({
      error: { code: 'INVALID_REQUEST', message: 'Check the request URL and body.' },
    });
  }

  if (error.type === 'entity.too.large') {
    return response.status(413).json({
      error: { code: 'BODY_TOO_LARGE', message: 'The request body exceeds the size limit.' },
    });
  }

  if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
    return response.status(415).json({
      error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send a supported request encoding.' },
    });
  }

  console.error('Unexpected request error', error.name);
  return response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' },
  });
}
