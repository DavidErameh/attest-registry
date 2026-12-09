// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IAttestationRegistry} from "../src/interfaces/IAttestationRegistry.sol";
import {BaseTest} from "./utils/BaseTest.sol";

contract AttestationRegistryTest is BaseTest {
    // C-U1
    function test_Attest_StoresRecord() public {
        vm.warp(1_700_000_000);
        uint256 id = _attest(alice, HASH_A);

        IAttestationRegistry.Attestation memory a = registry.getAttestation(id);
        assertEq(a.issuer, alice);
        assertEq(a.contentHash, HASH_A);
        assertEq(uint256(a.timestamp), 1_700_000_000);
        assertEq(a.cid, CID_A);
        assertEq(a.supersedes, 0);
        assertEq(a.supersededBy, 0);
        assertEq(uint256(a.revokedAt), 0);
    }

    // C-U2
    function test_Attest_EmitsEvent() public {
        vm.warp(1_700_000_123);
        vm.expectEmit(true, true, true, true);
        emit IAttestationRegistry.Attested(1, alice, HASH_A, CID_A, 0, 1_700_000_123);

        vm.prank(alice);
        registry.attest(HASH_A, CID_A, 0);
    }

    // C-U3
    function test_Attest_IncrementsIds() public {
        assertEq(_attest(alice, HASH_A), 1);
        assertEq(_attest(bob, HASH_A), 2);
        assertEq(_attest(carol, HASH_B), 3);
        assertEq(registry.attestationCount(), 3);
    }

    // C-U4
    function test_Attest_AllowsEmptyCid() public {
        vm.prank(alice);
        uint256 id = registry.attest(HASH_A, "", 0);
        assertEq(registry.getAttestation(id).cid.length, 0);
    }

    // C-U5
    function test_Attest_SameHashDifferentIssuers() public {
        uint256 id1 = _attest(alice, HASH_A);
        uint256 id2 = _attest(bob, HASH_A);

        assertEq(registry.idsByHashCount(HASH_A), 2);
        assertEq(registry.activeIdOf(alice, HASH_A), id1);
        assertEq(registry.activeIdOf(bob, HASH_A), id2);
    }

    // C-U6
    function test_Revert_Attest_ZeroHash() public {
        vm.expectRevert(IAttestationRegistry.ZeroHash.selector);
        vm.prank(alice);
        registry.attest(bytes32(0), CID_A, 0);
    }

    // C-U7
    function test_Revert_Attest_CidTooLong() public {
        bytes memory maxCid = new bytes(100);
        vm.prank(alice);
        uint256 id = registry.attest(HASH_A, maxCid, 0);
        assertEq(id, 1);

        bytes memory tooLong = new bytes(101);
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.CidTooLong.selector, 101));
        vm.prank(bob);
        registry.attest(HASH_A, tooLong, 0);
    }

    // C-U8
    function test_Revert_Attest_DuplicateActive() public {
        uint256 existingId = _attest(alice, HASH_A);

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.AlreadyAttested.selector, existingId)
        );
        vm.prank(alice);
        registry.attest(HASH_A, CID_A, 0);
    }

    // C-U9
    function test_Attest_AfterRevoke_AllowsNewId() public {
        uint256 id1 = _attest(alice, HASH_A);
        vm.prank(alice);
        registry.revoke(id1, "");

        uint256 id2 = _attest(alice, HASH_A);
        assertEq(id2, 2);
        assertEq(registry.activeIdOf(alice, HASH_A), id2);
    }

    // C-U10
    function test_Supersede_SetsPointers() public {
        uint256 oldId = _attest(alice, HASH_A);

        vm.warp(1_700_000_500);
        vm.expectEmit(true, true, true, true);
        emit IAttestationRegistry.Attested(2, alice, HASH_B, CID_A, oldId, 1_700_000_500);

        vm.prank(alice);
        uint256 newId = registry.attest(HASH_B, CID_A, oldId);

        assertEq(registry.getAttestation(newId).supersedes, oldId);
        assertEq(registry.getAttestation(oldId).supersededBy, newId);
    }

    // C-U11
    function test_Revert_Supersede_NotOwnerOfTarget() public {
        uint256 oldId = _attest(alice, HASH_A);

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.InvalidSupersede.selector, oldId)
        );
        vm.prank(bob);
        registry.attest(HASH_B, CID_A, oldId);
    }

    // C-U12
    function test_Revert_Supersede_UnknownTarget() public {
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.InvalidSupersede.selector, 999));
        vm.prank(alice);
        registry.attest(HASH_B, CID_A, 999);
    }

    // C-U13
    function test_Revert_Supersede_AlreadySuperseded() public {
        uint256 oldId = _attest(alice, HASH_A);
        vm.prank(alice);
        registry.attest(HASH_B, CID_A, oldId);

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.AlreadySuperseded.selector, oldId)
        );
        vm.prank(alice);
        registry.attest(keccak256("file-c"), CID_A, oldId);
    }

    // C-U14
    function test_Revert_Supersede_RevokedTarget() public {
        uint256 oldId = _attest(alice, HASH_A);
        vm.prank(alice);
        registry.revoke(oldId, "");

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.InvalidSupersede.selector, oldId)
        );
        vm.prank(alice);
        registry.attest(HASH_B, CID_A, oldId);
    }

    // C-U15
    function test_Revoke_SetsTimestamp_ClearsActiveId() public {
        uint256 id = _attest(alice, HASH_A);
        vm.warp(1_700_001_000);

        vm.prank(alice);
        registry.revoke(id, "");

        assertEq(uint256(registry.getAttestation(id).revokedAt), 1_700_001_000);
        assertEq(registry.activeIdOf(alice, HASH_A), 0);
    }

    // C-U16
    function test_Revoke_EmitsEvent() public {
        uint256 id = _attest(alice, HASH_A);
        bytes memory reasonCid = hex"01701220";

        vm.warp(1_700_001_234);
        vm.expectEmit(true, true, false, true);
        emit IAttestationRegistry.Revoked(id, alice, reasonCid, 1_700_001_234);

        vm.prank(alice);
        registry.revoke(id, reasonCid);
    }

    // C-U17
    function test_Revert_Revoke_NotIssuer() public {
        uint256 id = _attest(alice, HASH_A);

        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.NotIssuer.selector, bob, alice));
        vm.prank(bob);
        registry.revoke(id, "");
    }

    // C-U18
    function test_Revert_Revoke_Unknown() public {
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.UnknownAttestation.selector, 0));
        vm.prank(alice);
        registry.revoke(0, "");

        uint256 id = _attest(alice, HASH_A);
        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.UnknownAttestation.selector, id + 1)
        );
        vm.prank(alice);
        registry.revoke(id + 1, "");
    }

    // C-U19
    function test_Revert_Revoke_Twice() public {
        uint256 id = _attest(alice, HASH_A);
        vm.startPrank(alice);
        registry.revoke(id, "");

        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.AlreadyRevoked.selector, id));
        registry.revoke(id, "");
        vm.stopPrank();
    }

    // C-U20
    function test_Revert_Revoke_ReasonTooLong() public {
        uint256 id = _attest(alice, HASH_A);
        bytes memory tooLong = new bytes(101);

        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.CidTooLong.selector, 101));
        vm.prank(alice);
        registry.revoke(id, tooLong);
    }

    // C-U21
    function test_Revoke_SupersededRecord_Allowed() public {
        uint256 oldId = _attest(alice, HASH_A);
        vm.prank(alice);
        uint256 newId = registry.attest(HASH_B, CID_A, oldId);

        vm.warp(1_700_002_000);
        vm.prank(alice);
        registry.revoke(oldId, "");

        IAttestationRegistry.Attestation memory oldRec = registry.getAttestation(oldId);
        assertEq(uint256(oldRec.revokedAt), 1_700_002_000);
        assertEq(oldRec.supersededBy, newId);
    }

    // C-U22
    function test_SetProfile_StoresAndEmits() public {
        vm.expectEmit(true, false, false, true);
        emit IAttestationRegistry.ProfileSet(alice, "Acme Univ", "https://acme.edu");

        vm.prank(alice);
        registry.setProfile("Acme Univ", "https://acme.edu");

        IAttestationRegistry.Profile memory p = registry.profileOf(alice);
        assertEq(p.name, "Acme Univ");
        assertEq(p.url, "https://acme.edu");
    }

    // C-U23
    function test_Revert_SetProfile_TooLong() public {
        string memory maxName = new string(64);
        string memory maxUrl = new string(200);
        vm.prank(alice);
        registry.setProfile(maxName, maxUrl);

        string memory badName = new string(65);
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.NameTooLong.selector, 65));
        vm.prank(alice);
        registry.setProfile(badName, maxUrl);

        string memory badUrl = new string(201);
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.UrlTooLong.selector, 201));
        vm.prank(alice);
        registry.setProfile(maxName, badUrl);
    }

    // C-U24
    function test_SetProfile_Overwrite() public {
        vm.startPrank(alice);
        registry.setProfile("First", "https://first.example");
        registry.setProfile("Second", "https://second.example");
        vm.stopPrank();

        IAttestationRegistry.Profile memory p = registry.profileOf(alice);
        assertEq(p.name, "Second");
        assertEq(p.url, "https://second.example");
    }

    // C-U25
    function test_Revert_SetVerifiedIssuer_NonOwner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        registry.setVerifiedIssuer(alice, true);
    }

    // C-U26
    function test_SetVerifiedIssuer_Toggle() public {
        vm.expectEmit(true, false, false, true);
        emit IAttestationRegistry.IssuerVerificationSet(alice, true);
        vm.prank(owner);
        registry.setVerifiedIssuer(alice, true);
        assertTrue(registry.isVerifiedIssuer(alice));

        vm.expectEmit(true, false, false, true);
        emit IAttestationRegistry.IssuerVerificationSet(alice, false);
        vm.prank(owner);
        registry.setVerifiedIssuer(alice, false);
        assertFalse(registry.isVerifiedIssuer(alice));
    }

    // C-U27
    function test_Ownable2Step_RequiresAccept() public {
        vm.prank(owner);
        registry.transferOwnership(alice);
        assertEq(registry.owner(), owner);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vm.prank(alice);
        registry.setVerifiedIssuer(bob, true);

        vm.prank(alice);
        registry.acceptOwnership();
        assertEq(registry.owner(), alice);

        vm.prank(alice);
        registry.setVerifiedIssuer(bob, true);
        assertTrue(registry.isVerifiedIssuer(bob));
    }

    // C-U28
    function test_IdsByHash_Pagination() public {
        uint256 id1 = _attest(alice, HASH_A);
        uint256 id2 = _attest(bob, HASH_A);
        uint256 id3 = _attest(carol, HASH_A);

        uint256[] memory page1 = registry.idsByHash(HASH_A, 0, 2);
        assertEq(page1.length, 2);
        assertEq(page1[0], id1);
        assertEq(page1[1], id2);

        uint256[] memory page2 = registry.idsByHash(HASH_A, 2, 2);
        assertEq(page2.length, 1);
        assertEq(page2[0], id3);

        uint256[] memory empty = registry.idsByHash(HASH_A, 3, 10);
        assertEq(empty.length, 0);

        uint256[] memory zeroLimit = registry.idsByHash(HASH_A, 0, 0);
        assertEq(zeroLimit.length, 0);
    }

    // C-U29
    function test_Revert_IdsByHash_PageTooLarge() public {
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.PageTooLarge.selector, 101));
        registry.idsByHash(HASH_A, 0, 101);
    }

    // C-U30
    function test_Revert_GetAttestation_Unknown() public {
        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.UnknownAttestation.selector, 0));
        registry.getAttestation(0);

        vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.UnknownAttestation.selector, 1));
        registry.getAttestation(1);
    }

    // C-U31
    function test_Revert_SendEth() public {
        vm.prank(alice);
        (bool ok,) = address(registry).call{value: 1 ether}("");
        assertFalse(ok);
        assertEq(address(registry).balance, 0);
    }

    // C-U32
    function test_Owner_CannotAlterAttestation() public {
        uint256 id = _attest(alice, HASH_A);

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.NotIssuer.selector, owner, alice)
        );
        vm.prank(owner);
        registry.revoke(id, "");
    }

    // C-U33
    function test_Timestamp_UsesBlockTimestamp() public {
        vm.warp(1_750_000_999);
        uint256 id = _attest(alice, HASH_A);
        assertEq(uint256(registry.getAttestation(id).timestamp), 1_750_000_999);
    }
}
