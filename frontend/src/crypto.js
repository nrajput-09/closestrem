// Utility to convert ArrayBuffer to Base64 string
export const arrayBufferToBase64 = (buffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

// Utility to convert Base64 string to ArrayBuffer
export const base64ToArrayBuffer = (base64) => {
  const binary_string = window.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes.buffer;
};

// Generate an RSA-OAEP Key Pair for the user
export const generateRSAKeyPair = async () => {
  return await window.crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true, // extractable
    ['encrypt', 'decrypt']
  );
};

// Export RSA Public Key to a Base64 string (spki format)
export const exportPublicKey = async (publicKey) => {
  const exported = await window.crypto.subtle.exportKey('spki', publicKey);
  return arrayBufferToBase64(exported);
};

// Import an RSA Public Key from a Base64 string
export const importPublicKey = async (base64Key) => {
  const binaryDer = base64ToArrayBuffer(base64Key);
  return await window.crypto.subtle.importKey(
    'spki',
    binaryDer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256',
    },
    true,
    ['encrypt']
  );
};

// Export RSA Private Key to a Base64 string (pkcs8 format)
export const exportPrivateKey = async (privateKey) => {
  const exported = await window.crypto.subtle.exportKey('pkcs8', privateKey);
  return arrayBufferToBase64(exported);
};

// Import an RSA Private Key from a Base64 string
export const importPrivateKey = async (base64Key) => {
  const binaryDer = base64ToArrayBuffer(base64Key);
  return await window.crypto.subtle.importKey(
    'pkcs8',
    binaryDer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256',
    },
    true,
    ['decrypt']
  );
};

// Generate a random AES-GCM symmetric key
export const generateAESKey = async () => {
  return await window.crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  );
};

// Export AES key to a raw ArrayBuffer
export const exportAESKey = async (aesKey) => {
  return await window.crypto.subtle.exportKey('raw', aesKey);
};

// Import AES key from raw ArrayBuffer
export const importAESKey = async (rawKeyBuffer) => {
  return await window.crypto.subtle.importKey(
    'raw',
    rawKeyBuffer,
    'AES-GCM',
    true,
    ['encrypt', 'decrypt']
  );
};

// Encrypt a string message using an AES-GCM key
export const encryptMessageWithAES = async (aesKey, messageText) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(messageText);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const ciphertext = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    aesKey,
    data
  );

  return {
    ciphertext: arrayBufferToBase64(ciphertext),
    iv: arrayBufferToBase64(iv),
  };
};

// Decrypt an AES-GCM encrypted message
export const decryptMessageWithAES = async (aesKey, ciphertextB64, ivB64) => {
  const ciphertextBuffer = base64ToArrayBuffer(ciphertextB64);
  const ivBuffer = base64ToArrayBuffer(ivB64);

  const decrypted = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(ivBuffer),
    },
    aesKey,
    ciphertextBuffer
  );

  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
};

// Encrypt an AES raw key using a recipient's RSA Public Key
export const encryptAESKeyWithRSA = async (rsaPublicKey, aesKeyBuffer) => {
  const encryptedKey = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaPublicKey,
    aesKeyBuffer
  );
  return arrayBufferToBase64(encryptedKey);
};

// Decrypt an encrypted AES key using our own RSA Private Key
export const decryptAESKeyWithRSA = async (rsaPrivateKey, encryptedAesKeyB64) => {
  const encryptedKeyBuffer = base64ToArrayBuffer(encryptedAesKeyB64);
  return await window.crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivateKey,
    encryptedKeyBuffer
  );
};
