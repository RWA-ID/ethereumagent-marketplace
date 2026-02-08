// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title IERC8004
 * @notice Interface for ERC-8004 AI Agent Metadata Standard
 * @dev See https://eips.ethereum.org/EIPS/eip-8004
 */
interface IERC8004 {
    /**
     * @notice Emitted when agent metadata is updated
     * @param agentId The unique identifier for the agent
     * @param metadataURI URI pointing to the agent's metadata
     */
    event AgentMetadataUpdated(uint256 indexed agentId, string metadataURI);

    /**
     * @notice Get the metadata URI for an agent
     * @param agentId The unique identifier for the agent
     * @return The URI pointing to the agent's metadata (IPFS, HTTP, etc.)
     */
    function agentURI(uint256 agentId) external view returns (string memory);

    /**
     * @notice Get agent capabilities
     * @param agentId The unique identifier for the agent
     * @return Array of capability identifiers
     */
    function getCapabilities(uint256 agentId) external view returns (string[] memory);

    /**
     * @notice Check if agent has a specific capability
     * @param agentId The unique identifier for the agent
     * @param capability The capability to check
     * @return Whether the agent has the capability
     */
    function hasCapability(uint256 agentId, string calldata capability) external view returns (bool);
}
