/**
 * Recursively strips keys starting with '$' or containing '.' from an object in-place.
 * Prevents MongoDB NoSQL operator injection (e.g., { "$ne": "" }, { "$gt": "" })
 * while leaving legitimate string values (emails, prices, remarks) untouched.
 */
const stripDangerousKeys = (target) => {
  if (!target || typeof target !== 'object') {
    return;
  }

  if (Array.isArray(target)) {
    target.forEach((item) => stripDangerousKeys(item));
    return;
  }

  Object.keys(target).forEach((key) => {
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
      return;
    }

    const value = target[key];
    if (value && typeof value === 'object') {
      stripDangerousKeys(value);
    }
  });
};

/**
 * Express middleware that sanitizes req.body, req.query, and req.params on every request.
 */
const sanitizeRequest = (req, res, next) => {
  if (req.body) stripDangerousKeys(req.body);
  if (req.query) stripDangerousKeys(req.query);
  if (req.params) stripDangerousKeys(req.params);
  next();
};

module.exports = sanitizeRequest;