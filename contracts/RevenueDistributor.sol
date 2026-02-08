// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RevenueDistributor
 * @notice Receives revenue from AI agents and automatically distributes to current NFT holder
 * @dev Each agent NFT should have its own RevenueDistributor instance
 */
contract RevenueDistributor is ReentrancyGuard {
    IERC721 public immutable agentNFT;
    uint256 public immutable tokenId;
    
    bool public agentPaused;
    uint256 public totalRevenueDistributed;
    
    // Events
    event RevenueReceived(
        address indexed from,
        uint256 amount,
        uint256 timestamp
    );
    
    event RevenueDistributed(
        address indexed recipient,
        uint256 amount,
        uint256 timestamp
    );
    
    event AgentPaused(
        address indexed pausedBy,
        uint256 timestamp
    );
    
    event AgentUnpaused(
        address indexed unpausedBy,
        uint256 timestamp
    );
    
    event EmergencyWithdraw(
        address indexed recipient,
        uint256 amount,
        uint256 timestamp
    );
    
    modifier onlyNFTHolder() {
        require(agentNFT.ownerOf(tokenId) == msg.sender, "Not NFT holder");
        _;
    }
    
    constructor(address _agentNFT, uint256 _tokenId) {
        require(_agentNFT != address(0), "Invalid NFT address");
        agentNFT = IERC721(_agentNFT);
        tokenId = _tokenId;
        agentPaused = false;
    }
    
    /**
     * @notice Receive ETH revenue from agent
     * @dev Automatically forwards to current NFT holder
     */
    receive() external payable {
        require(msg.value > 0, "No value sent");
        
        emit RevenueReceived(msg.sender, msg.value, block.timestamp);
        
        // Get current NFT holder
        address currentHolder = agentNFT.ownerOf(tokenId);
        
        // Distribute revenue immediately
        (bool success, ) = payable(currentHolder).call{value: msg.value}("");
        require(success, "Transfer failed");
        
        totalRevenueDistributed += msg.value;
        
        emit RevenueDistributed(currentHolder, msg.value, block.timestamp);
    }
    
    /**
     * @notice Pause agent execution (only NFT holder)
     * @dev Agent should check this before executing trades
     */
    function pauseAgent() external onlyNFTHolder {
        require(!agentPaused, "Already paused");
        agentPaused = true;
        emit AgentPaused(msg.sender, block.timestamp);
    }
    
    /**
     * @notice Unpause agent execution (only NFT holder)
     */
    function unpauseAgent() external onlyNFTHolder {
        require(agentPaused, "Not paused");
        agentPaused = false;
        emit AgentUnpaused(msg.sender, block.timestamp);
    }
    
    /**
     * @notice Check if agent can execute
     * @return Whether agent is allowed to execute
     */
    function canExecute() external view returns (bool) {
        return !agentPaused;
    }
    
    /**
     * @notice Emergency withdraw for stuck funds (only NFT holder)
     * @dev Should only be used if automatic distribution fails
     */
    function emergencyWithdraw() external onlyNFTHolder nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance to withdraw");
        
        (bool success, ) = payable(msg.sender).call{value: balance}("");
        require(success, "Withdrawal failed");
        
        totalRevenueDistributed += balance;
        
        emit EmergencyWithdraw(msg.sender, balance, block.timestamp);
    }
    
    /**
     * @notice Get current NFT holder
     * @return Current owner of the agent NFT
     */
    function getCurrentHolder() external view returns (address) {
        return agentNFT.ownerOf(tokenId);
    }
    
    /**
     * @notice Get contract balance
     * @return Current ETH balance in the contract
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
