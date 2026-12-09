import {
  createUseReadContract,
  createUseWriteContract,
  createUseSimulateContract,
  createUseWatchContractEvent,
} from 'wagmi/codegen'

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// AttestationRegistry
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

export const attestationRegistryAbi = [
  {
    type: 'constructor',
    inputs: [
      { name: 'initialOwner', internalType: 'address', type: 'address' },
    ],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_CID_LENGTH',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_NAME_LENGTH',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_PAGE_SIZE',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_URL_LENGTH',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'acceptOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'issuer', internalType: 'address', type: 'address' },
      { name: 'contentHash', internalType: 'bytes32', type: 'bytes32' },
    ],
    name: 'activeIdOf',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'contentHash', internalType: 'bytes32', type: 'bytes32' },
      { name: 'cid', internalType: 'bytes', type: 'bytes' },
      { name: 'supersedesId', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'attest',
    outputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'attestationCount',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    name: 'getAttestation',
    outputs: [
      {
        name: '',
        internalType: 'struct IAttestationRegistry.Attestation',
        type: 'tuple',
        components: [
          { name: 'issuer', internalType: 'address', type: 'address' },
          { name: 'timestamp', internalType: 'uint64', type: 'uint64' },
          { name: 'revokedAt', internalType: 'uint64', type: 'uint64' },
          { name: 'contentHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'supersedes', internalType: 'uint256', type: 'uint256' },
          { name: 'supersededBy', internalType: 'uint256', type: 'uint256' },
          { name: 'cid', internalType: 'bytes', type: 'bytes' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: 'contentHash', internalType: 'bytes32', type: 'bytes32' },
      { name: 'offset', internalType: 'uint256', type: 'uint256' },
      { name: 'limit', internalType: 'uint256', type: 'uint256' },
    ],
    name: 'idsByHash',
    outputs: [{ name: '', internalType: 'uint256[]', type: 'uint256[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'contentHash', internalType: 'bytes32', type: 'bytes32' }],
    name: 'idsByHashCount',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'issuer', internalType: 'address', type: 'address' }],
    name: 'isVerifiedIssuer',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'owner',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'pendingOwner',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'issuer', internalType: 'address', type: 'address' }],
    name: 'profileOf',
    outputs: [
      {
        name: '',
        internalType: 'struct IAttestationRegistry.Profile',
        type: 'tuple',
        components: [
          { name: 'name', internalType: 'string', type: 'string' },
          { name: 'url', internalType: 'string', type: 'string' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'renounceOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'id', internalType: 'uint256', type: 'uint256' },
      { name: 'reasonCid', internalType: 'bytes', type: 'bytes' },
    ],
    name: 'revoke',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'name', internalType: 'string', type: 'string' },
      { name: 'url', internalType: 'string', type: 'string' },
    ],
    name: 'setProfile',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: 'issuer', internalType: 'address', type: 'address' },
      { name: 'verified', internalType: 'bool', type: 'bool' },
    ],
    name: 'setVerifiedIssuer',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: 'newOwner', internalType: 'address', type: 'address' }],
    name: 'transferOwnership',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'id', internalType: 'uint256', type: 'uint256', indexed: true },
      {
        name: 'issuer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'contentHash',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: true,
      },
      { name: 'cid', internalType: 'bytes', type: 'bytes', indexed: false },
      {
        name: 'supersedes',
        internalType: 'uint256',
        type: 'uint256',
        indexed: false,
      },
      {
        name: 'timestamp',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
    ],
    name: 'Attested',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'issuer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      { name: 'verified', internalType: 'bool', type: 'bool', indexed: false },
    ],
    name: 'IssuerVerificationSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'previousOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'newOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'OwnershipTransferStarted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'previousOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'newOwner',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'OwnershipTransferred',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'issuer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      { name: 'name', internalType: 'string', type: 'string', indexed: false },
      { name: 'url', internalType: 'string', type: 'string', indexed: false },
    ],
    name: 'ProfileSet',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      { name: 'id', internalType: 'uint256', type: 'uint256', indexed: true },
      {
        name: 'issuer',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'reasonCid',
        internalType: 'bytes',
        type: 'bytes',
        indexed: false,
      },
      {
        name: 'timestamp',
        internalType: 'uint64',
        type: 'uint64',
        indexed: false,
      },
    ],
    name: 'Revoked',
  },
  {
    type: 'error',
    inputs: [{ name: 'existingId', internalType: 'uint256', type: 'uint256' }],
    name: 'AlreadyAttested',
  },
  {
    type: 'error',
    inputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    name: 'AlreadyRevoked',
  },
  {
    type: 'error',
    inputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    name: 'AlreadySuperseded',
  },
  {
    type: 'error',
    inputs: [{ name: 'length', internalType: 'uint256', type: 'uint256' }],
    name: 'CidTooLong',
  },
  {
    type: 'error',
    inputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    name: 'InvalidSupersede',
  },
  {
    type: 'error',
    inputs: [{ name: 'length', internalType: 'uint256', type: 'uint256' }],
    name: 'NameTooLong',
  },
  {
    type: 'error',
    inputs: [
      { name: 'caller', internalType: 'address', type: 'address' },
      { name: 'issuer', internalType: 'address', type: 'address' },
    ],
    name: 'NotIssuer',
  },
  {
    type: 'error',
    inputs: [{ name: 'owner', internalType: 'address', type: 'address' }],
    name: 'OwnableInvalidOwner',
  },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'OwnableUnauthorizedAccount',
  },
  {
    type: 'error',
    inputs: [{ name: 'limit', internalType: 'uint256', type: 'uint256' }],
    name: 'PageTooLarge',
  },
  {
    type: 'error',
    inputs: [{ name: 'id', internalType: 'uint256', type: 'uint256' }],
    name: 'UnknownAttestation',
  },
  {
    type: 'error',
    inputs: [{ name: 'length', internalType: 'uint256', type: 'uint256' }],
    name: 'UrlTooLong',
  },
  { type: 'error', inputs: [], name: 'ZeroHash' },
] as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// React
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__
 */
export const useReadAttestationRegistry = /*#__PURE__*/ createUseReadContract({
  abi: attestationRegistryAbi,
})

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"MAX_CID_LENGTH"`
 */
export const useReadAttestationRegistryMaxCidLength =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'MAX_CID_LENGTH',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"MAX_NAME_LENGTH"`
 */
export const useReadAttestationRegistryMaxNameLength =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'MAX_NAME_LENGTH',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"MAX_PAGE_SIZE"`
 */
export const useReadAttestationRegistryMaxPageSize =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'MAX_PAGE_SIZE',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"MAX_URL_LENGTH"`
 */
export const useReadAttestationRegistryMaxUrlLength =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'MAX_URL_LENGTH',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"activeIdOf"`
 */
export const useReadAttestationRegistryActiveIdOf =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'activeIdOf',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"attestationCount"`
 */
export const useReadAttestationRegistryAttestationCount =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'attestationCount',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"getAttestation"`
 */
export const useReadAttestationRegistryGetAttestation =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'getAttestation',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"idsByHash"`
 */
export const useReadAttestationRegistryIdsByHash =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'idsByHash',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"idsByHashCount"`
 */
export const useReadAttestationRegistryIdsByHashCount =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'idsByHashCount',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"isVerifiedIssuer"`
 */
export const useReadAttestationRegistryIsVerifiedIssuer =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'isVerifiedIssuer',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"owner"`
 */
export const useReadAttestationRegistryOwner =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'owner',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"pendingOwner"`
 */
export const useReadAttestationRegistryPendingOwner =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'pendingOwner',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"profileOf"`
 */
export const useReadAttestationRegistryProfileOf =
  /*#__PURE__*/ createUseReadContract({
    abi: attestationRegistryAbi,
    functionName: 'profileOf',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__
 */
export const useWriteAttestationRegistry = /*#__PURE__*/ createUseWriteContract(
  { abi: attestationRegistryAbi },
)

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"acceptOwnership"`
 */
export const useWriteAttestationRegistryAcceptOwnership =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'acceptOwnership',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"attest"`
 */
export const useWriteAttestationRegistryAttest =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'attest',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"renounceOwnership"`
 */
export const useWriteAttestationRegistryRenounceOwnership =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'renounceOwnership',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"revoke"`
 */
export const useWriteAttestationRegistryRevoke =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'revoke',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"setProfile"`
 */
export const useWriteAttestationRegistrySetProfile =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'setProfile',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"setVerifiedIssuer"`
 */
export const useWriteAttestationRegistrySetVerifiedIssuer =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'setVerifiedIssuer',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"transferOwnership"`
 */
export const useWriteAttestationRegistryTransferOwnership =
  /*#__PURE__*/ createUseWriteContract({
    abi: attestationRegistryAbi,
    functionName: 'transferOwnership',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__
 */
export const useSimulateAttestationRegistry =
  /*#__PURE__*/ createUseSimulateContract({ abi: attestationRegistryAbi })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"acceptOwnership"`
 */
export const useSimulateAttestationRegistryAcceptOwnership =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'acceptOwnership',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"attest"`
 */
export const useSimulateAttestationRegistryAttest =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'attest',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"renounceOwnership"`
 */
export const useSimulateAttestationRegistryRenounceOwnership =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'renounceOwnership',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"revoke"`
 */
export const useSimulateAttestationRegistryRevoke =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'revoke',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"setProfile"`
 */
export const useSimulateAttestationRegistrySetProfile =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'setProfile',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"setVerifiedIssuer"`
 */
export const useSimulateAttestationRegistrySetVerifiedIssuer =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'setVerifiedIssuer',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link attestationRegistryAbi}__ and `functionName` set to `"transferOwnership"`
 */
export const useSimulateAttestationRegistryTransferOwnership =
  /*#__PURE__*/ createUseSimulateContract({
    abi: attestationRegistryAbi,
    functionName: 'transferOwnership',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__
 */
export const useWatchAttestationRegistryEvent =
  /*#__PURE__*/ createUseWatchContractEvent({ abi: attestationRegistryAbi })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"Attested"`
 */
export const useWatchAttestationRegistryAttestedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'Attested',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"IssuerVerificationSet"`
 */
export const useWatchAttestationRegistryIssuerVerificationSetEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'IssuerVerificationSet',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"OwnershipTransferStarted"`
 */
export const useWatchAttestationRegistryOwnershipTransferStartedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'OwnershipTransferStarted',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"OwnershipTransferred"`
 */
export const useWatchAttestationRegistryOwnershipTransferredEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'OwnershipTransferred',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"ProfileSet"`
 */
export const useWatchAttestationRegistryProfileSetEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'ProfileSet',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link attestationRegistryAbi}__ and `eventName` set to `"Revoked"`
 */
export const useWatchAttestationRegistryRevokedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: attestationRegistryAbi,
    eventName: 'Revoked',
  })
