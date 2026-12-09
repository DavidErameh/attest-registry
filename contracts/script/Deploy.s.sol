// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {AttestationRegistry} from "../src/AttestationRegistry.sol";

contract Deploy is Script {
    error ZeroOwner();
    error MainnetConfirmationRequired();

    function run() external returns (AttestationRegistry registry) {
        address owner = vm.envAddress("OWNER_ADDRESS");
        if (owner == address(0)) revert ZeroOwner();

        if (block.chainid == 8453) {
            string memory confirm = vm.envOr("CONFIRM_MAINNET", string(""));
            if (keccak256(bytes(confirm)) != keccak256(bytes("yes"))) {
                revert MainnetConfirmationRequired();
            }
        }

        vm.startBroadcast();
        registry = new AttestationRegistry(owner);
        vm.stopBroadcast();

        string memory obj = "deploy";
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeAddress(obj, "address", address(registry));
        vm.serializeUint(obj, "deployBlock", block.number);
        vm.serializeString(obj, "txHash", "");
        vm.serializeAddress(obj, "owner", owner);
        vm.serializeString(obj, "solc", "0.8.24");
        vm.serializeString(obj, "gitCommit", "");
        vm.serializeBool(obj, "verified", false);
        string memory json = vm.serializeString(obj, "explorerUrl", "");

        string memory outPath =
            string.concat("../deployments/", vm.toString(block.chainid), ".json");
        vm.writeJson(json, outPath);

        console2.log("AttestationRegistry deployed at:", address(registry));
        console2.log("Deployment record written to:", outPath);
        console2.log(
            "Verify with: forge verify-contract <ADDRESS> src/AttestationRegistry.sol:AttestationRegistry --chain-id",
            block.chainid
        );
    }
}
