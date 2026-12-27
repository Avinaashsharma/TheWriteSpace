const MAX_AVATAR_DATA_URL_LENGTH = 200_000;
const AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Return true for empty strings or valid absolute HTTP/HTTPS URLs.
 */
export const isValidHttpUrl = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return !trimmed;
  if (!/^https?:\/\/[^/]/i.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
};

/**
 * Return true for valid HTTP/HTTPS URLs, empty strings, or small base64 JPEG/PNG/WebP data URLs
 * whose decoded bytes match the declared image signature.
 */
export const isValidAvatarUrl = (value) => {
  if (isValidHttpUrl(value)) return true;
  if (typeof value !== 'string') return false;

  const trimmed = value.trim();
  if (trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) return false;

  const match = AVATAR_DATA_URL_REGEX.exec(trimmed);
  if (!match) return false;

  const [, format, base64Payload] = match;
  const bytes = Buffer.from(base64Payload, 'base64');

  if (format === 'jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (format === 'png') {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE);
  }
  if (format === 'webp') {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
};
