// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AttestationRegistry} from "../../src/AttestationRegistry.sol";
import {IAttestationRegistry} from "../../src/interfaces/IAttestationRegistry.sol";

contract Handler is Test {
    AttestationRegistry public immutable registry;
    address public immutable owner;

    address[] public actors;
    bytes32[] public hashPool;

    struct GhostSnapshot {
        address issuer;
        bytes32 contentHash;
        uint64 timestamp;
        bytes32 cidHash;
        uint256 supersedes;
    }

    uint256 public ghostCount;
    mapping(uint256 => GhostSnapshot) public ghostSnapshot;
    mapping(uint256 => uint64) public ghostRevokedAt;
    mapping(uint256 => uint256) public ghostSupersededBy;
    mapping(bytes32 => uint256[]) internal _ghostIdsByHash;

    constructor(AttestationRegistry _registry, address _owner) {
        registry = _registry;
        owner = _owner;

        actors.push(makeAddr("actor0"));
        actors.push(makeAddr("actor1"));
        actors.push(makeAddr("actor2"));

        hashPool.push(keccak256("doc-0"));
        hashPool.push(keccak256("doc-1"));
        hashPool.push(keccak256("doc-2"));
        hashPool.push(keccak256("doc-3"));
    }

    function actorsLength() external view returns (uint256) {
        return actors.length;
    }

    function hashPoolLength() external view returns (uint256) {
        return hashPool.length;
    }

    function ghostIdsByHashLength(bytes32 h) external view returns (uint256) {
        return _ghostIdsByHash[h].length;
    }

    function ghostIdsByHashAt(bytes32 h, uint256 idx) external view returns (uint256) {
        return _ghostIdsByHash[h][idx];
    }

    function attest(uint256 actorSeed, uint256 hashSeed, uint8 cidLen, uint256 supersedeSeed)
        external
    {
        address actor = actors[actorSeed % actors.length];
        bytes32 h = hashPool[hashSeed % hashPool.length];
        uint256 len = bound(cidLen, 0, 120);
        bytes memory cid = new bytes(len);
        uint256 supId = ghostCount == 0 ? 0 : supersedeSeed % (ghostCount + 2);

        vm.prank(actor);
        try registry.attest(h, cid, supId) returns (uint256 id) {
            ghostCount++;
            ghostSnapshot[id] = GhostSnapshot({
                issuer: actor,
                contentHash: h,
                timestamp: uint64(block.timestamp),
                cidHash: keccak256(cid),
                supersedes: supId
            });
            _ghostIdsByHash[h].push(id);
            if (supId != 0) {
                ghostSupersededBy[supId] = id;
            }
        } catch {}
    }

    function revoke(uint256 actorSeed, uint256 idSeed, uint8 reasonLen) external {
        if (ghostCount == 0) return;
        address actor = actors[actorSeed % actors.length];
        uint256 id = bound(idSeed, 1, ghostCount + 1);
        bytes memory reason = new bytes(bound(reasonLen, 0, 110));

        vm.prank(actor);
        try registry.revoke(id, reason) {
            ghostRevokedAt[id] = uint64(block.timestamp);
        } catch {}
    }

    function setProfile(uint256 actorSeed, uint8 nameLen, uint16 urlLen) external {
        address actor = actors[actorSeed % actors.length];
        string memory name = new string(bound(nameLen, 0, 80));
        string memory url = new string(bound(urlLen, 0, 220));

        vm.prank(actor);
        try registry.setProfile(name, url) {} catch {}
    }

    function setVerified(uint256 addrSeed, bool verified) external {
        address target = actors[addrSeed % actors.length];
        vm.prank(owner);
        try registry.setVerifiedIssuer(target, verified) {} catch {}
    }

    function warp(uint256 secs) external {
        uint256 delta = bound(secs, 1, 7 days);
        vm.warp(block.timestamp + delta);
    }
}
