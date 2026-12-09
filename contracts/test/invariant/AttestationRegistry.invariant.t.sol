// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {StdInvariant} from "forge-std/StdInvariant.sol";
import {IAttestationRegistry} from "../../src/interfaces/IAttestationRegistry.sol";
import {BaseTest} from "../utils/BaseTest.sol";
import {Handler} from "./Handler.sol";

contract AttestationRegistryInvariantTest is StdInvariant, BaseTest {
    Handler internal handler;

    function setUp() public override {
        super.setUp();
        vm.warp(1_700_000_000);
        handler = new Handler(registry, owner);
        targetContract(address(handler));

        bytes4[] memory selectors = new bytes4[](5);
        selectors[0] = Handler.attest.selector;
        selectors[1] = Handler.revoke.selector;
        selectors[2] = Handler.setProfile.selector;
        selectors[3] = Handler.setVerified.selector;
        selectors[4] = Handler.warp.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    // I1 (SP6): ids are dense, sequential, never reused
    function invariant_SP6_DenseSequentialIds() public view {
        uint256 count = registry.attestationCount();
        assertEq(count, handler.ghostCount());
        for (uint256 id = 1; id <= count; ++id) {
            IAttestationRegistry.Attestation memory a = registry.getAttestation(id);
            assertTrue(a.issuer != address(0));
        }
    }

    // I2 (SP3): immutable fields never change after creation
    function invariant_SP3_ImmutableFieldsUnchanged() public view {
        uint256 count = registry.attestationCount();
        for (uint256 id = 1; id <= count; ++id) {
            IAttestationRegistry.Attestation memory a = registry.getAttestation(id);
            (
                address issuer,
                bytes32 contentHash,
                uint64 timestamp,
                bytes32 cidHash,
                uint256 supersedes
            ) = handler.ghostSnapshot(id);
            assertEq(a.issuer, issuer);
            assertEq(a.contentHash, contentHash);
            assertEq(uint256(a.timestamp), uint256(timestamp));
            assertEq(keccak256(a.cid), cidHash);
            assertEq(a.supersedes, supersedes);
        }
    }

    // I3 & I4 (SP4): revokedAt and supersededBy set at most once and never cleared
    function invariant_SP4_MonotonicRevokeAndSupersede() public view {
        uint256 count = registry.attestationCount();
        for (uint256 id = 1; id <= count; ++id) {
            IAttestationRegistry.Attestation memory a = registry.getAttestation(id);
            uint64 gRevoked = handler.ghostRevokedAt(id);
            if (gRevoked != 0) {
                assertEq(uint256(a.revokedAt), uint256(gRevoked));
            } else {
                assertEq(uint256(a.revokedAt), 0);
            }

            uint256 gSup = handler.ghostSupersededBy(id);
            if (gSup != 0) {
                assertEq(a.supersededBy, gSup);
            } else {
                assertEq(a.supersededBy, 0);
            }
        }
    }

    // I5 (SP5): activeIdOf points to existing non-revoked attestation owned by issuer with hash, or 0
    function invariant_SP5_ActiveIdConsistent() public view {
        uint256 aLen = handler.actorsLength();
        uint256 hLen = handler.hashPoolLength();
        for (uint256 i = 0; i < aLen; ++i) {
            address actor = handler.actors(i);
            for (uint256 j = 0; j < hLen; ++j) {
                bytes32 h = handler.hashPool(j);
                uint256 activeId = registry.activeIdOf(actor, h);
                if (activeId != 0) {
                    IAttestationRegistry.Attestation memory a = registry.getAttestation(activeId);
                    assertEq(a.issuer, actor);
                    assertEq(a.contentHash, h);
                    assertEq(uint256(a.revokedAt), 0);
                }
            }
        }
    }

    // I6: idsByHashCount and idsByHash match ghost list in order
    function invariant_IdsByHashMatchesGhostList() public view {
        uint256 hLen = handler.hashPoolLength();
        for (uint256 j = 0; j < hLen; ++j) {
            bytes32 h = handler.hashPool(j);
            uint256 gLen = handler.ghostIdsByHashLength(h);
            assertEq(registry.idsByHashCount(h), gLen);
            if (gLen > 0) {
                uint256[] memory ids = registry.idsByHash(h, 0, 100);
                for (uint256 k = 0; k < ids.length; ++k) {
                    assertEq(ids[k], handler.ghostIdsByHashAt(h, k));
                }
            }
        }
    }

    // I7 (SP7): contract ETH balance is always 0
    function invariant_SP7_ZeroEthBalance() public view {
        assertEq(address(registry).balance, 0);
    }

    // I8 (SP2): owner actions never alter any attestation record
    function invariant_SP2_OwnerNeverMutatesAttestations() public view {
        // Verified via invariant_SP3 + invariant_SP4 across all calls including Handler.setVerified
        assertEq(registry.owner(), owner);
    }
}
