// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {AttestationRegistry} from "../src/AttestationRegistry.sol";

contract SetVerifiedIssuer is Script {
    function run() external {
        address registryAddr = vm.envAddress("REGISTRY_ADDRESS");
        address issuer = vm.envAddress("ISSUER");
        bool verified = vm.envBool("VERIFIED");

        vm.startBroadcast();
        AttestationRegistry(registryAddr).setVerifiedIssuer(issuer, verified);
        vm.stopBroadcast();

        console2.log("Updated verified status for:", issuer, "to:", verified);
    }
}
