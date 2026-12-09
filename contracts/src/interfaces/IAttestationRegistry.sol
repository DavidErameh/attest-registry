// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAttestationRegistry {
    // ---------- Types ----------
    struct Attestation {
        address issuer; // wallet that registered it
        uint64 timestamp; // block.timestamp at creation
        uint64 revokedAt; // 0 = not revoked
        bytes32 contentHash; // SHA-256 of the raw file bytes
        uint256 supersedes; // id this attestation replaces (0 = none)
        uint256 supersededBy; // id that replaced this one (0 = none)
        bytes cid; // raw CID bytes; may be empty
    }

    struct Profile {
        string name;
        string url;
    }

    // ---------- Events ----------
    event Attested(
        uint256 indexed id,
        address indexed issuer,
        bytes32 indexed contentHash,
        bytes cid,
        uint256 supersedes,
        uint64 timestamp
    );
    event Revoked(uint256 indexed id, address indexed issuer, bytes reasonCid, uint64 timestamp);
    event ProfileSet(address indexed issuer, string name, string url);
    event IssuerVerificationSet(address indexed issuer, bool verified);

    // ---------- Errors ----------
    error ZeroHash();
    error CidTooLong(uint256 length);
    error NameTooLong(uint256 length);
    error UrlTooLong(uint256 length);
    error AlreadyAttested(uint256 existingId);
    error UnknownAttestation(uint256 id);
    error NotIssuer(address caller, address issuer);
    error AlreadyRevoked(uint256 id);
    error AlreadySuperseded(uint256 id);
    error InvalidSupersede(uint256 id);
    error PageTooLarge(uint256 limit);

    // ---------- Writes ----------
    function attest(bytes32 contentHash, bytes calldata cid, uint256 supersedesId)
        external
        returns (uint256 id);

    function revoke(uint256 id, bytes calldata reasonCid) external;

    function setProfile(string calldata name, string calldata url) external;

    /// @dev onlyOwner. The ONLY privileged action.
    function setVerifiedIssuer(address issuer, bool verified) external;

    // ---------- Reads ----------
    function getAttestation(uint256 id) external view returns (Attestation memory);
    function attestationCount() external view returns (uint256);
    function idsByHashCount(bytes32 contentHash) external view returns (uint256);
    function idsByHash(bytes32 contentHash, uint256 offset, uint256 limit)
        external
        view
        returns (uint256[] memory);
    function activeIdOf(address issuer, bytes32 contentHash) external view returns (uint256);
    function profileOf(address issuer) external view returns (Profile memory);
    function isVerifiedIssuer(address issuer) external view returns (bool);
}
