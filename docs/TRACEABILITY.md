# Traceability Matrix

Maps every contract function rule (PRD Section 6.5) and security property (PRD Section 6.6) to its verifying tests.

## Function Rules (Section 6.5)

| Function / Rule | Test(s) |
|---|---|
| `attest`: stores record & emits `Attested` | `test_Attest_StoresRecord`, `test_Attest_EmitsEvent` |
| `attest`: dense sequential ids (`1, 2, 3...`) | `test_Attest_IncrementsIds` |
| `attest`: allows empty CID (`""`) | `test_Attest_AllowsEmptyCid` |
| `attest`: same hash by different issuers | `test_Attest_SameHashDifferentIssuers` |
| `attest`: `ZeroHash()` on `bytes32(0)` | `test_Revert_Attest_ZeroHash` |
| `attest`: `CidTooLong()` when `cid.length > 100` | `test_Revert_Attest_CidTooLong`, `testFuzz_Attest_CidLengthBoundary` |
| `attest`: `AlreadyAttested(existingId)` for active duplicate | `test_Revert_Attest_DuplicateActive` |
| `attest`: re-attest allowed after `revoke` | `test_Attest_AfterRevoke_AllowsNewId` |
| `attest`: `supersedesId` sets `supersedes` and `supersededBy` | `test_Supersede_SetsPointers`, `testFuzz_Supersede_Chain` |
| `attest`: `InvalidSupersede` (non-owner, unknown, revoked) | `test_Revert_Supersede_NotOwnerOfTarget`, `test_Revert_Supersede_UnknownTarget`, `test_Revert_Supersede_RevokedTarget` |
| `attest`: `AlreadySuperseded` on double supersede | `test_Revert_Supersede_AlreadySuperseded` |
| `revoke`: sets `revokedAt`, clears `_activeId`, emits `Revoked` | `test_Revoke_SetsTimestamp_ClearsActiveId`, `test_Revoke_EmitsEvent` |
| `revoke`: `NotIssuer` for non-issuer | `test_Revert_Revoke_NotIssuer`, `testFuzz_Revoke_OnlyIssuer` |
| `revoke`: `UnknownAttestation` for `0` or `> count` | `test_Revert_Revoke_Unknown` |
| `revoke`: `AlreadyRevoked` on second revoke | `test_Revert_Revoke_Twice` |
| `revoke`: `CidTooLong` on `reasonCid.length > 100` | `test_Revert_Revoke_ReasonTooLong` |
| `revoke`: superseded record can still be revoked | `test_Revoke_SupersededRecord_Allowed` |
| `setProfile`: stores & emits, overwrites, length bounds (`64`/`200`) | `test_SetProfile_StoresAndEmits`, `test_Revert_SetProfile_TooLong`, `test_SetProfile_Overwrite`, `testFuzz_Profile_LengthBoundaries` |
| `setVerifiedIssuer`: `onlyOwner` + toggle + events | `test_Revert_SetVerifiedIssuer_NonOwner`, `test_SetVerifiedIssuer_Toggle` |
| `getAttestation`: `UnknownAttestation` on missing id | `test_Revert_GetAttestation_Unknown` |
| `idsByHash`: pagination + `PageTooLarge` | `test_IdsByHash_Pagination`, `test_Revert_IdsByHash_PageTooLarge`, `testFuzz_IdsByHash_Pagination` |
| `timestamp` uses `block.timestamp` | `test_Timestamp_UsesBlockTimestamp` |

## Security Properties (Section 6.6)

| Property | Description | Verified By |
|---|---|---|
| SP1 | Only the issuer can revoke their attestation | `test_Revert_Revoke_NotIssuer`, `testFuzz_Revoke_OnlyIssuer` |
| SP2 | Owner cannot modify or remove attestations | `test_Owner_CannotAlterAttestation`, `invariant_SP2_OwnerNeverMutatesAttestations` |
| SP3 | Immutable fields never change after creation | `invariant_SP3_ImmutableFieldsUnchanged` |
| SP4 | `revokedAt` and `supersededBy` set at most once and never cleared | `invariant_SP4_MonotonicRevokeAndSupersede` |
| SP5 | `_activeId` points to existing non-revoked attestation by `(issuer, hash)` or is `0` | `invariant_SP5_ActiveIdConsistent` |
| SP6 | Ids are dense, sequential, never reused | `test_Attest_IncrementsIds`, `invariant_SP6_DenseSequentialIds` |
| SP7 | Contract ETH balance is always `0`; plain ETH sends revert | `test_Revert_SendEth`, `invariant_SP7_ZeroEthBalance` |
| SP8 | Ownership transfer is two-step (`Ownable2Step`) | `test_Ownable2Step_RequiresAccept` |

## Mutation Sanity Check (2026-12-09)

| Temporary Mutation | Expected Failure | Observed Result |
|---|---|---|
| Remove `NotIssuer` check in `revoke` | `test_Revert_Revoke_NotIssuer` | Failed (`next call did not revert as expected`) |
| Remove `AlreadySuperseded` check in `attest` | `test_Revert_Supersede_AlreadySuperseded` | Failed (`next call did not revert as expected`) |
| Skip `_activeId` clearing in `revoke` | `test_Revoke_SetsTimestamp_ClearsActiveId` | Failed (`assertion failed: 1 != 0`) |
