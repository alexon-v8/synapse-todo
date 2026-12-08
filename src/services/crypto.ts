/**
 * SYNAPSE CRYPTO ENGINE
 * Zero-Knowledge Client-Side Encryption
 * PBKDF2 (SHA-256, 100k rounds) + AES-GCM 256-bit
 */

const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH_BITS = 256;
const SALT_BYTE_LENGTH = 16;
const IV_BYTE_LENGTH = 12;

export interface EncryptedPackage {
  ciphertext: string; // Base64
  iv: string;         // Base64
  salt: string;       // Base64
  version: number;
}

/**
 * Converts Uint8Array to Base64 string
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Converts Base64 string to Uint8Array
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Derives a 256-bit AES-GCM CryptoKey from a passphrase and salt using PBKDF2.
 */
export async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts string or Uint8Array data using AES-GCM 256-bit with PBKDF2 derived key.
 */
export async function encryptData(
  data: string | Uint8Array,
  passphrase: string
): Promise<EncryptedPackage> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTE_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTE_LENGTH));
  const key = await deriveKey(passphrase, salt);

  const rawBytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;

  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as unknown as BufferSource,
    },
    key,
    rawBytes as unknown as BufferSource
  );

  return {
    ciphertext: uint8ArrayToBase64(new Uint8Array(encryptedBuffer)),
    iv: uint8ArrayToBase64(iv),
    salt: uint8ArrayToBase64(salt),
    version: 1,
  };
}

/**
 * Decrypts an EncryptedPackage using AES-GCM 256-bit with PBKDF2 derived key.
 */
export async function decryptData(
  pkg: EncryptedPackage,
  passphrase: string,
  asString = true
): Promise<string | Uint8Array> {
  const salt = base64ToUint8Array(pkg.salt);
  const iv = base64ToUint8Array(pkg.iv);
  const ciphertextBytes = base64ToUint8Array(pkg.ciphertext);

  const key = await deriveKey(passphrase, salt);

  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv as unknown as BufferSource,
    },
    key,
    ciphertextBytes as unknown as BufferSource
  );

  const decryptedBytes = new Uint8Array(decryptedBuffer);
  return asString ? new TextDecoder().decode(decryptedBytes) : decryptedBytes;
}

/**
 * Hashes an arbitrary string with SHA-256 (e.g. for room IDs or checksum verification)
 */
export async function sha256Hex(text: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
