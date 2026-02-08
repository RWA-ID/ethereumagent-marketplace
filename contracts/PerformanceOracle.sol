// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./AgentNFT.sol";

/**
 * @title PerformanceOracle
 * @notice Stores and verifies performance metrics for AI agents
 * @dev Only verified agent execution addresses can report metrics
 */
contract PerformanceOracle {
    AgentNFT public immutable agentNFT;
    
    struct PerformanceMetrics {
        uint256 totalRevenue;      // Total revenue generated in wei
        uint256 tradesExecuted;    // Number of trades/actions executed
        uint256 winRate;           // Win rate in basis points (0-10000, where 10000 = 100%)
        uint256 lastUpdated;       // Timestamp of last update
        bool hasData;              // Whether metrics exist for this agent
    }
    
    // Mapping from token ID to performance metrics
    mapping(uint256 => PerformanceMetrics) public metrics;
    
    // Events
    event MetricsReported(
        uint256 indexed tokenId,
        address indexed reportedBy,
        uint256 totalRevenue,
        uint256 tradesExecuted,
        uint256 winRate,
        uint256 timestamp
    );
    
    constructor(address _agentNFT) {
        require(_agentNFT != address(0), "Invalid AgentNFT address");
        agentNFT = AgentNFT(_agentNFT);
    }
    
    /**
     * @notice Report performance metrics for an agent
     * @dev Can only be called by the verified execution address for this agent
     * @param tokenId The agent NFT token ID
     * @param totalRevenue Total revenue generated in wei
     * @param tradesExecuted Number of trades/actions executed
     * @param winRate Win rate in basis points (0-10000)
     */
    function reportMetrics(
        uint256 tokenId,
        uint256 totalRevenue,
        uint256 tradesExecuted,
        uint256 winRate
    ) external {
        // Get the verified execution address for this agent
        address verifiedAddress = agentNFT.getAgentExecutionAddress(tokenId);
        require(msg.sender == verifiedAddress, "Only verified agent can report");
        require(winRate <= 10000, "Invalid win rate");
        
        metrics[tokenId] = PerformanceMetrics({
            totalRevenue: totalRevenue,
            tradesExecuted: tradesExecuted,
            winRate: winRate,
            lastUpdated: block.timestamp,
            hasData: true
        });
        
        emit MetricsReported(
            tokenId,
            msg.sender,
            totalRevenue,
            tradesExecuted,
            winRate,
            block.timestamp
        );
    }
    
    /**
     * @notice Get performance metrics for an agent
     * @param tokenId The agent NFT token ID
     * @return Performance metrics struct
     */
    function getMetrics(uint256 tokenId) external view returns (PerformanceMetrics memory) {
        return metrics[tokenId];
    }
    
    /**
     * @notice Check if metrics are recent (within 7 days)
     * @param tokenId The agent NFT token ID
     * @return Whether metrics exist and are recent
     */
    function hasRecentMetrics(uint256 tokenId) external view returns (bool) {
        PerformanceMetrics memory m = metrics[tokenId];
        if (!m.hasData) return false;
        return (block.timestamp - m.lastUpdated) <= 7 days;
    }
    
    /**
     * @notice Check if agent has positive performance
     * @param tokenId The agent NFT token ID
     * @return Whether agent has generated revenue
     */
    function hasPositivePerformance(uint256 tokenId) external view returns (bool) {
        return metrics[tokenId].totalRevenue > 0;
    }
    
    /**
     * @notice Get time since last update
     * @param tokenId The agent NFT token ID
     * @return Seconds since last metrics update
     */
    function timeSinceLastUpdate(uint256 tokenId) external view returns (uint256) {
        if (!metrics[tokenId].hasData) return type(uint256).max;
        return block.timestamp - metrics[tokenId].lastUpdated;
    }
}
