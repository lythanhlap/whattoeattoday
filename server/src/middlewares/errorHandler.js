export function notFoundHandler(_request, _response, next) {
  const error = new Error('Route not found');
  error.statusCode = 404;
  error.code = 'ROUTE_NOT_FOUND';
  next(error);
}

export function errorHandler(error, request, response, next) {
  const isInvalidIdentifier = error.code === 'P2023';
  const statusCode = isInvalidIdentifier ? 400 : error.statusCode || 500;
  const isServerError = statusCode >= 500;

  void next;

  if (isServerError) {
    const code = /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code ?? '') ? error.code : 'INTERNAL_SERVER_ERROR';
    console.error('[server-error]', { method: request.method, route: request.route?.path, statusCode, code });
  }

  response.status(statusCode).json({
    data: null,
    meta: {},
    error: {
      code: isInvalidIdentifier
        ? 'INVALID_IDENTIFIER'
        : isServerError
          ? 'INTERNAL_SERVER_ERROR'
          : error.code || 'REQUEST_ERROR',
      message: isInvalidIdentifier
        ? 'Identifier is invalid'
        : isServerError
          ? 'Internal server error'
          : error.message,
      ...(!isServerError && error.details ? { details: error.details } : {}),
    },
  });
}
