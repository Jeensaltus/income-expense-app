/**
 * Simple Reversible Encryption Utility
 * Uses Base64 encoding. While not cryptographically secure against targeted attacks,
 * it obfuscates passwords in the database file (db.json) to prevent casual viewing
 * while allowing the Admin page to decrypt and display the original passwords.
 */

export function encrypt(text: string): string {
  try {
    // encodeURIComponent handles UTF-8 characters safely before btoa
    return btoa(encodeURIComponent(text));
  } catch {
    return text; // fallback if encoding fails
  }
}

export function decrypt(encodedText: string): string {
  try {
    return decodeURIComponent(atob(encodedText));
  } catch {
    return encodedText; // return as-is if decoding fails (e.g. not base64)
  }
}
