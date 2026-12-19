
import assert from "node:assert/strict";

import {
  generateSigningSecret,
  encryptSecret,
  decryptSecret,
} from "../src/utils/encryption.js";

const secret = generateSigningSecret();

// Test 1: Signing secret format
assert.match(secret, /^whsec_[a-f0-9]{64}$/);
console.log("PASS: Signing secret format");

// Test 2: Unique signing secrets
assert.notEqual(secret, generateSigningSecret());
console.log("PASS: Unique signing secrets");

// Test 3: Encryption
const encrypted = encryptSecret(secret);

assert.notEqual(encrypted, secret);
assert.ok(!encrypted.includes(secret));
console.log("PASS: Secret encryption");

// Test 4: Decryption
assert.equal(decryptSecret(encrypted), secret);
console.log("PASS: Secret decryption");

// Test 5: Random IV
const encryptedAgain = encryptSecret(secret);

assert.notEqual(encrypted, encryptedAgain);
assert.equal(decryptSecret(encryptedAgain), secret);
console.log("PASS: Random IV produces unique ciphertext");

// Test 6: Tampering detection
const parts = encrypted.split(":");
const ciphertext = parts[3]!;

parts[3] =
  (ciphertext[0] === "a" ? "b" : "a") +
  ciphertext.slice(1);

assert.throws(() => decryptSecret(parts.join(":")));
console.log("PASS: Tampered ciphertext rejected");

// Test 7: Invalid encrypted format
assert.throws(() => decryptSecret("invalid"));
console.log("PASS: Invalid encrypted format rejected");

// Test 8: Unsupported version
assert.throws(() =>
  decryptSecret(encrypted.replace(/^v1:/, "v2:"))
);

console.log("PASS: Unsupported version rejected");

console.log("\nAll 8 encryption tests passed.");
