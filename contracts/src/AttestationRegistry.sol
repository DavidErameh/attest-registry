// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IAttestationRegistry} from "./interfaces/IAttestationRegistry.sol";

/// @title AttestationRegistry
/// @notice Append-only on-chain registry for SHA-256 file-integrity attestations.
/// @dev Immutable, holds no ETH, no upgrade proxy, and no external contract calls.
contract AttestationRegistry is IAttestationRegistry, Ownable2Step {
    uint256 public constant MAX_CID_LENGTH = 100;
    uint256 public constant MAX_NAME_LENGTH = 64;
    uint256 public constant MAX_URL_LENGTH = 200;
    uint256 public constant MAX_PAGE_SIZE = 100;

    uint256 private _nextId = 1; // ids start at 1; 0 means "none"
    mapping(uint256 => Attestation) private _attestations;
    mapping(bytes32 => uint256[]) private _idsByHash;
    mapping(address => mapping(bytes32 => uint256)) private _activeId; // issuer+hash -> id (0 if none/revoked)
    mapping(address => Profile) private _profiles;
    mapping(address => bool) private _verified;

    /// @notice Initializes the registry with the initial owner.
    /// @param initialOwner Address granted owner privileges (verified-issuer badge management only).
    constructor(address initialOwner) Ownable(initialOwner) {}

    /// @notice Registers a new file-integrity attestation for `contentHash`.
    /// @param contentHash Non-zero SHA-256 digest of the file bytes.
    /// @param cid Optional raw IPFS CID bytes (0 to MAX_CID_LENGTH bytes).
    /// @param supersedesId Optional existing attestation id by the same issuer to supersede (0 if none).
    /// @return id Newly assigned dense sequential attestation id.
    /// @dev Reverts with ZeroHash, CidTooLong, AlreadyAttested, InvalidSupersede, or AlreadySuperseded.
    function attest(bytes32 contentHash, bytes calldata cid, uint256 supersedesId)
        external
        returns (uint256 id)
    {
        if (contentHash == bytes32(0)) revert ZeroHash();
        if (cid.length > MAX_CID_LENGTH) revert CidTooLong(cid.length);

        uint256 existingId = _activeId[msg.sender][contentHash];
        if (existingId != 0) revert AlreadyAttested(existingId);

        if (supersedesId != 0) {
            Attestation storage target = _attestations[supersedesId];
            if (target.issuer != msg.sender || target.revokedAt != 0) {
                revert InvalidSupersede(supersedesId);
            }
            if (target.supersededBy != 0) revert AlreadySuperseded(supersedesId);
        }

        id = _nextId++;
        uint64 ts = uint64(block.timestamp);

        _attestations[id] = Attestation({
            issuer: msg.sender,
            timestamp: ts,
            revokedAt: 0,
            contentHash: contentHash,
            supersedes: supersedesId,
            supersededBy: 0,
            cid: cid
        });
        _idsByHash[contentHash].push(id);
        _activeId[msg.sender][contentHash] = id;

        if (supersedesId != 0) {
            _attestations[supersedesId].supersededBy = id;
        }

        emit Attested(id, msg.sender, contentHash, cid, supersedesId, ts);
    }

    /// @notice Permanently revokes an existing attestation owned by the caller.
    /// @param id Attestation id to revoke.
    /// @param reasonCid Optional raw IPFS CID bytes pointing to revocation reason metadata.
    /// @dev Reverts with UnknownAttestation, NotIssuer, AlreadyRevoked, or CidTooLong.
    function revoke(uint256 id, bytes calldata reasonCid) external {
        Attestation storage a = _attestations[id];
        address issuer = a.issuer;
        if (issuer == address(0)) revert UnknownAttestation(id);
        if (issuer != msg.sender) revert NotIssuer(msg.sender, issuer);
        if (a.revokedAt != 0) revert AlreadyRevoked(id);
        if (reasonCid.length > MAX_CID_LENGTH) revert CidTooLong(reasonCid.length);

        uint64 ts = uint64(block.timestamp);
        a.revokedAt = ts;

        if (_activeId[issuer][a.contentHash] == id) {
            _activeId[issuer][a.contentHash] = 0;
        }

        emit Revoked(id, msg.sender, reasonCid, ts);
    }

    /// @notice Sets or overwrites the caller's issuer display profile.
    /// @param name Display name (up to MAX_NAME_LENGTH UTF-8 bytes).
    /// @param url Website or verification URL (up to MAX_URL_LENGTH UTF-8 bytes).
    /// @dev Reverts with NameTooLong or UrlTooLong.
    function setProfile(string calldata name, string calldata url) external {
        uint256 nameLen = bytes(name).length;
        if (nameLen > MAX_NAME_LENGTH) revert NameTooLong(nameLen);
        uint256 urlLen = bytes(url).length;
        if (urlLen > MAX_URL_LENGTH) revert UrlTooLong(urlLen);

        _profiles[msg.sender] = Profile({name: name, url: url});
        emit ProfileSet(msg.sender, name, url);
    }

    /// @notice Grants or revokes the verified-issuer badge for `issuer`.
    /// @param issuer Address whose verification status is updated.
    /// @param verified True to mark verified, false to unmark.
    /// @dev Restricted to `onlyOwner`. The only privileged action in the registry.
    function setVerifiedIssuer(address issuer, bool verified) external onlyOwner {
        _verified[issuer] = verified;
        emit IssuerVerificationSet(issuer, verified);
    }

    /// @notice Returns the full attestation record for `id`.
    /// @param id Attestation id to query.
    /// @return The Attestation struct.
    /// @dev Reverts with UnknownAttestation if `id` does not exist.
    function getAttestation(uint256 id) external view returns (Attestation memory) {
        Attestation memory a = _attestations[id];
        if (a.issuer == address(0)) revert UnknownAttestation(id);
        return a;
    }

    /// @notice Returns the total number of attestations created so far.
    /// @return Total attestation count.
    function attestationCount() external view returns (uint256) {
        return _nextId - 1;
    }

    /// @notice Returns how many attestations exist for `contentHash`.
    /// @param contentHash SHA-256 digest to query.
    /// @return Number of attestations for `contentHash`.
    function idsByHashCount(bytes32 contentHash) external view returns (uint256) {
        return _idsByHash[contentHash].length;
    }

    /// @notice Returns a paginated slice of attestation ids for `contentHash`.
    /// @param contentHash SHA-256 digest to query.
    /// @param offset Starting index in the id list.
    /// @param limit Maximum number of ids to return (<= MAX_PAGE_SIZE).
    /// @return Slice of attestation ids, or empty array if `offset` is out of bounds.
    /// @dev Reverts with PageTooLarge if `limit > MAX_PAGE_SIZE`.
    function idsByHash(bytes32 contentHash, uint256 offset, uint256 limit)
        external
        view
        returns (uint256[] memory)
    {
        if (limit > MAX_PAGE_SIZE) revert PageTooLarge(limit);
        uint256[] storage all = _idsByHash[contentHash];
        if (offset >= all.length || limit == 0) {
            return new uint256[](0);
        }
        uint256 end = offset + limit;
        if (end > all.length) {
            end = all.length;
        }
        uint256 len = end - offset;
        uint256[] memory slice = new uint256[](len);
        for (uint256 i = 0; i < len; ++i) {
            slice[i] = all[offset + i];
        }
        return slice;
    }

    /// @notice Returns the active (non-revoked) attestation id for `(issuer, contentHash)`, or 0.
    /// @param issuer Issuer address.
    /// @param contentHash SHA-256 digest.
    /// @return Active attestation id, or 0 if none or revoked.
    function activeIdOf(address issuer, bytes32 contentHash) external view returns (uint256) {
        return _activeId[issuer][contentHash];
    }

    /// @notice Returns the profile for `issuer`.
    /// @param issuer Issuer address.
    /// @return Profile struct (`name`, `url`).
    function profileOf(address issuer) external view returns (Profile memory) {
        return _profiles[issuer];
    }

    /// @notice Returns whether `issuer` holds the verified-issuer badge.
    /// @param issuer Issuer address.
    /// @return True if verified.
    function isVerifiedIssuer(address issuer) external view returns (bool) {
        return _verified[issuer];
    }
}
