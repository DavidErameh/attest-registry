// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAttestationRegistry} from "../src/interfaces/IAttestationRegistry.sol";
import {BaseTest} from "./utils/BaseTest.sol";

contract AttestationRegistryFuzzTest is BaseTest {
    // C-F1
    function testFuzz_Attest_AnyNonZeroHash(bytes32 h) public {
        vm.assume(h != bytes32(0));
        vm.prank(alice);
        uint256 id = registry.attest(h, CID_A, 0);

        assertEq(registry.activeIdOf(alice, h), id);
        assertEq(registry.idsByHashCount(h), 1);
        uint256[] memory ids = registry.idsByHash(h, 0, 10);
        assertEq(ids.length, 1);
        assertEq(ids[0], id);
    }

    // C-F2
    function testFuzz_Attest_CidLengthBoundary(uint8 len) public {
        len = uint8(bound(len, 0, 200));
        bytes memory cid = new bytes(len);

        if (len <= 100) {
            vm.prank(alice);
            uint256 id = registry.attest(HASH_A, cid, 0);
            assertEq(registry.getAttestation(id).cid.length, len);
        } else {
            vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.CidTooLong.selector, len));
            vm.prank(alice);
            registry.attest(HASH_A, cid, 0);
        }
    }

    // C-F3
    function testFuzz_Revoke_OnlyIssuer(address caller) public {
        vm.assume(caller != alice);
        uint256 id = _attest(alice, HASH_A);

        vm.expectRevert(
            abi.encodeWithSelector(IAttestationRegistry.NotIssuer.selector, caller, alice)
        );
        vm.prank(caller);
        registry.revoke(id, "");
    }

    // C-F4
    function testFuzz_Profile_LengthBoundaries(uint8 n, uint16 u) public {
        uint256 nameLen = bound(n, 0, 128);
        uint256 urlLen = bound(u, 0, 300);
        string memory name = new string(nameLen);
        string memory url = new string(urlLen);

        if (nameLen > 64) {
            vm.expectRevert(
                abi.encodeWithSelector(IAttestationRegistry.NameTooLong.selector, nameLen)
            );
            vm.prank(alice);
            registry.setProfile(name, url);
        } else if (urlLen > 200) {
            vm.expectRevert(
                abi.encodeWithSelector(IAttestationRegistry.UrlTooLong.selector, urlLen)
            );
            vm.prank(alice);
            registry.setProfile(name, url);
        } else {
            vm.prank(alice);
            registry.setProfile(name, url);
            IAttestationRegistry.Profile memory p = registry.profileOf(alice);
            assertEq(bytes(p.name).length, nameLen);
            assertEq(bytes(p.url).length, urlLen);
        }
    }

    // C-F5
    function testFuzz_IdsByHash_Pagination(uint8 count, uint8 offset, uint8 limit) public {
        uint256 n = bound(count, 0, 25);
        uint256[] memory expected = new uint256[](n);
        for (uint256 i = 0; i < n; ++i) {
            address actor = address(uint160(0x1000 + i));
            vm.prank(actor);
            expected[i] = registry.attest(HASH_A, CID_A, 0);
        }

        uint256 off = bound(offset, 0, 30);
        uint256 lim = bound(limit, 0, 110);

        if (lim > 100) {
            vm.expectRevert(abi.encodeWithSelector(IAttestationRegistry.PageTooLarge.selector, lim));
            registry.idsByHash(HASH_A, off, lim);
            return;
        }

        uint256[] memory actual = registry.idsByHash(HASH_A, off, lim);
        if (off >= n || lim == 0) {
            assertEq(actual.length, 0);
            return;
        }

        uint256 end = off + lim;
        if (end > n) end = n;
        assertEq(actual.length, end - off);
        for (uint256 i = 0; i < actual.length; ++i) {
            assertEq(actual[i], expected[off + i]);
        }
    }

    // C-F6
    function testFuzz_Supersede_Chain(uint8 depth) public {
        uint256 n = bound(depth, 1, 20);
        uint256 prevId = 0;

        for (uint256 i = 0; i < n; ++i) {
            bytes32 h = keccak256(abi.encodePacked("v", i));
            vm.prank(alice);
            uint256 id = registry.attest(h, CID_A, prevId);
            assertEq(registry.getAttestation(id).supersedes, prevId);
            if (prevId != 0) {
                assertEq(registry.getAttestation(prevId).supersededBy, id);
            }
            prevId = id;
        }

        uint256 nonSuperseded = 0;
        for (uint256 id = 1; id <= n; ++id) {
            if (registry.getAttestation(id).supersededBy == 0) {
                nonSuperseded++;
                assertEq(id, prevId);
            }
        }
        assertEq(nonSuperseded, 1);
    }
}
