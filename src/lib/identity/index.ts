export type { Signer } from './types'
export { createNip07Signer, isNip07Available } from './nip07Signer'
export { createLocalKeySigner, npubFromHex, decodeNsec, encodeNsec } from './localKeySigner'
export {
  hasStoredIdentity,
  getStoredIdentityMeta,
  saveLocalIdentity,
  unlockLocalIdentity,
  deleteLocalIdentity,
  exportLocalIdentity,
  importIdentityBackup,
} from './keyStore'
export type { IdentityBackup } from './keyStore'
export { encryptWithPassphrase, decryptWithPassphrase } from './passphraseCrypto'
export type { EncryptedBlob } from './passphraseCrypto'
export { IDENTITY_AVATAR_PALETTE, identityAvatarColor, identityAvatarLetters } from './avatar'
