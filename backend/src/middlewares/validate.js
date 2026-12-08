import { hasSuspiciousMarkup } from '../utils/sanitize.js';

function checkObjectForXss(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const val of Object.values(obj)) {
    if (typeof val === 'string' && hasSuspiciousMarkup(val)) {
      return true;
    }
    if (typeof val === 'object' && val !== null && checkObjectForXss(val)) {
      return true;
    }
  }
  return false;
}

export function validate(schema) {
  return (req, res, next) => {
    if (checkObjectForXss(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Input mengandung karakter atau skrip berbahaya yang tidak diizinkan.'
      });
    }

    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }));
      return res.status(400).json({
        success: false,
        message: errors[0]?.message || 'Data input tidak valid.',
        errors
      });
    }

    req.validatedBody = result.data;
    return next();
  };
}
