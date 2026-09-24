// AES-256-GCM Encryption utilities for credential protection

const ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12; // 96 bits for GCM
const AUTH_TAG_LENGTH = 128; // 128 bits

/**
 * Derives a CryptoKey from a base64-encoded master key
 */
async function getKey(base64Key: string): Promise<CryptoKey> {
  const keyData = Uint8Array.from(atob(base64Key), c => c.charCodeAt(0));
  
  return await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: ALGORITHM },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts plaintext using AES-256-GCM
 * @param plaintext - The text to encrypt
 * @param base64Key - Base64-encoded 256-bit key
 * @returns Encrypted string in format: iv:authTag:ciphertext (all base64)
 */
export async function encrypt(plaintext: string, base64Key: string): Promise<string> {
  const key = await getKey(base64Key);
  
  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  
  // Encode plaintext
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  
  // Encrypt
  const encrypted = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv,
      tagLength: AUTH_TAG_LENGTH,
    },
    key,
    data
  );
  
  // In WebCrypto, the auth tag is appended to the ciphertext
  const encryptedArray = new Uint8Array(encrypted);
  const ciphertext = encryptedArray.slice(0, -16); // Everything except last 16 bytes
  const authTag = encryptedArray.slice(-16); // Last 16 bytes is auth tag
  
  // Convert to base64
  const ivBase64 = btoa(String.fromCharCode(...iv));
  const authTagBase64 = btoa(String.fromCharCode(...authTag));
  const ciphertextBase64 = btoa(String.fromCharCode(...ciphertext));
  
  return `${ivBase64}:${authTagBase64}:${ciphertextBase64}`;
}

/**
 * Decrypts ciphertext encrypted with AES-256-GCM
 * @param encryptedData - Encrypted string in format: iv:authTag:ciphertext
 * @param base64Key - Base64-encoded 256-bit key
 * @returns Decrypted plaintext
 */
export async function decrypt(encryptedData: string, base64Key: string): Promise<string> {
  const key = await getKey(base64Key);
  
  // Parse the encrypted data
  const parts = encryptedData.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted data format');
  }
  
  const [ivBase64, authTagBase64, ciphertextBase64] = parts;
  
  // Decode from base64
  const iv = Uint8Array.from(atob(ivBase64), c => c.charCodeAt(0));
  const authTag = Uint8Array.from(atob(authTagBase64), c => c.charCodeAt(0));
  const ciphertext = Uint8Array.from(atob(ciphertextBase64), c => c.charCodeAt(0));
  
  // Combine ciphertext and auth tag (WebCrypto expects them together)
  const combined = new Uint8Array(ciphertext.length + authTag.length);
  combined.set(ciphertext);
  combined.set(authTag, ciphertext.length);
  
  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    {
      name: ALGORITHM,
      iv,
      tagLength: AUTH_TAG_LENGTH,
    },
    key,
    combined
  );
  
  // Decode to string
  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Checks if a string appears to be encrypted (matches our format)
 */
export function isEncrypted(value: string): boolean {
  if (!value) return false;
  const parts = value.split(':');
  return parts.length === 3 && parts.every(p => p.length > 0);
}

export class CredentialDecryptError extends Error {
  constructor() {
    super('Credentials konden niet ontsleuteld worden (configuratiefout: controleer CREDENTIALS_ENCRYPTION_KEY)');
    this.name = 'CredentialDecryptError';
  }
}

/**
 * Decrypts a value. Legacy plaintext (not in encrypted format) is returned as-is.
 * On decryption failure a CredentialDecryptError is thrown — the ciphertext is
 * NEVER returned as if it were the secret.
 */
export async function safeDecrypt(value: string | null, base64Key: string): Promise<string | null> {
  if (!value) return null;
  if (!isEncrypted(value)) return value;
  if (!base64Key) throw new CredentialDecryptError();
  try {
    return await decrypt(value, base64Key);
  } catch {
    console.error('Credential decryption failed');
    throw new CredentialDecryptError();
  }
}
