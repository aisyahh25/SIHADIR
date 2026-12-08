export function stripHtml(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[<>]/g, '').trim();
}

export function hasSuspiciousMarkup(value) {
  if (typeof value !== 'string') return false;
  return /<script|javascript:|onerror=|onload=/i.test(value);
}

export function cleanText(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}
