export function providerError(detail, status, retryAfter) {
  const error = new Error();
  if (status === 429 || /rate.limit|too many requests|quota|resource.exhausted/i.test(detail)) error.kind = 'rateLimit';
  else if (status === 402 || /insufficient.credit|credit balance/i.test(detail)) error.kind = 'credits';
  else if ([401, 403].includes(status)) error.kind = 'authError';
  else error.kind = 'providerFailure';
  error.status = status;
  if (retryAfter) {
    const seconds = /^\d+(\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : (Date.parse(retryAfter) - Date.now()) / 1000;
    if (Number.isFinite(seconds) && seconds > 0) error.retrySeconds = Math.ceil(seconds);
  }
  return error;
}

export async function checkResponse(response) {
  if (!response.ok) {
    throw providerError(await response.text(), response.status, response.headers.get('retry-after'));
  }
}
