// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AttestationRegistry} from "../../src/AttestationRegistry.sol";
import {IAttestationRegistry} from "../../src/interfaces/IAttestationRegistry.sol";

abstract contract BaseTest is Test {
    AttestationRegistry internal registry;

    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");

    bytes32 internal constant HASH_A = keccak256("file-a");
    bytes32 internal constant HASH_B = keccak256("file-b");
    bytes internal constant CID_A =
        hex"01701220ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    function setUp() public virtual {
        registry = new AttestationRegistry(owner);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
        vm.deal(carol, 10 ether);
    }

    function _attest(address who, bytes32 h) internal returns (uint256) {
        vm.prank(who);
        return registry.attest(h, CID_A, 0);
    }
}
