/**
 * Extracts the filename from an HTTP Content-Disposition header.
 * Example: 'attachment; filename="LMS-Leads-Report-2026-12-21.xlsx"'
 */
export const extractFilenameFromHeader = (headerValue, fallbackName) => {
  if (!headerValue) return fallbackName;

  const match = headerValue.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1].trim());
    } catch {
      return match[1].trim();
    }
  }

  return fallbackName;
};

/**
 * Triggers a browser download from an Axios Blob response and frees memory immediately.
 */
export const triggerBlobDownload = (blobData, mimeType, filename) => {
  const blob = new Blob([blobData], { type: mimeType });
  const blobUrl = window.URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Release temporary object URL on next tick
  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
};

/**
 * When an Axios request uses responseType: 'blob' and the server returns a 400/500 JSON error,
 * error.response.data is a Blob instead of an object. This helper decodes the real message.
 */
export const parseBlobErrorMessage = async (
  err,
  fallback = 'Failed to export report.'
) => {
  const data = err?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }

  return err?.response?.data?.message || fallback;
};