// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./IERC8004.sol";

/**
 * @title AgentNFT
 * @notice ERC-721 + ERC-8004 NFT representing ownership of autonomous AI agents
 * @dev Each NFT represents a unique agent with verified execution address and revenue distributor
 */
contract AgentNFT is ERC721, Ownable, IERC8004 {
    uint256 private _nextTokenId;
    
    struct AgentMetadata {
        string ipfsHash;              // IPFS hash containing full agent config
        address agentExecutionAddress; // Verified address that can report performance metrics
        address revenueDistributor;    // Contract address that receives and distributes agent revenue
        address creator;               // Original creator of the agent
        uint256 createdAt;            // Timestamp of creation
        string[] capabilities;         // ERC-8004: Agent capabilities
    }
    
    // Mapping from token ID to agent metadata
    mapping(uint256 => AgentMetadata) public agentMetadata;
    
    // Events (AgentMetadataUpdated inherited from IERC8004)
    event AgentMinted(
        uint256 indexed tokenId,
        address indexed creator,
        address agentExecutionAddress,
        address revenueDistributor,
        string ipfsHash,
        string[] capabilities
    );
    
    event AgentCapabilitiesUpdated(
        uint256 indexed tokenId,
        string[] capabilities
    );
    
    constructor() ERC721("EthereumAgent", "EAGENT") Ownable(msg.sender) {
        _nextTokenId = 1; // Start token IDs at 1
    }
    
    /**
     * @notice Mint a new agent NFT with ERC-8004 capabilities
     * @param ipfsHash IPFS hash containing agent configuration and metadata
     * @param agentExecutionAddress Address that will execute the agent and report metrics
     * @param revenueDistributor Address of the revenue distribution contract
     * @param capabilities Array of capability strings (e.g., ["defi", "yield-farming", "arbitrage"])
     * @return tokenId The ID of the newly minted agent NFT
     */
    function mint(
        string calldata ipfsHash,
        address agentExecutionAddress,
        address revenueDistributor,
        string[] calldata capabilities
    ) external returns (uint256) {
        require(agentExecutionAddress != address(0), "Invalid execution address");
        require(revenueDistributor != address(0), "Invalid revenue distributor");
        require(bytes(ipfsHash).length > 0, "Empty IPFS hash");
        require(capabilities.length > 0, "Must have at least one capability");
        
        uint256 tokenId = _nextTokenId++;
        
        _safeMint(msg.sender, tokenId);
        
        agentMetadata[tokenId] = AgentMetadata({
            ipfsHash: ipfsHash,
            agentExecutionAddress: agentExecutionAddress,
            revenueDistributor: revenueDistributor,
            creator: msg.sender,
            createdAt: block.timestamp,
            capabilities: capabilities
        });
        
        emit AgentMinted(
            tokenId,
            msg.sender,
            agentExecutionAddress,
            revenueDistributor,
            ipfsHash,
            capabilities
        );
        
        emit AgentMetadataUpdated(tokenId, string(abi.encodePacked("ipfs://", ipfsHash)));
        
        return tokenId;
    }
    
    /**
     * @notice Update agent metadata IPFS hash (by owner)
     * @dev Useful for agent updates/improvements while maintaining same execution address
     * @param tokenId The agent NFT token ID
     * @param newIpfsHash New IPFS hash for updated agent configuration
     */
    function updateMetadata(uint256 tokenId, string calldata newIpfsHash) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(bytes(newIpfsHash).length > 0, "Empty IPFS hash");
        
        agentMetadata[tokenId].ipfsHash = newIpfsHash;
        
        emit AgentMetadataUpdated(tokenId, string(abi.encodePacked("ipfs://", newIpfsHash)));
    }
    
    /**
     * @notice Update agent capabilities (by owner)
     * @param tokenId The agent NFT token ID
     * @param capabilities New capabilities array
     */
    function updateCapabilities(uint256 tokenId, string[] calldata capabilities) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        require(capabilities.length > 0, "Must have at least one capability");
        
        agentMetadata[tokenId].capabilities = capabilities;
        
        emit AgentCapabilitiesUpdated(tokenId, capabilities);
    }
    
    /**
     * @notice ERC-8004: Get the metadata URI for an agent
     * @param agentId The agent NFT token ID
     * @return The IPFS URI for the agent metadata
     */
    function agentURI(uint256 agentId) external view override returns (string memory) {
        _requireOwned(agentId);
        return string(abi.encodePacked("ipfs://", agentMetadata[agentId].ipfsHash));
    }
    
    /**
     * @notice ERC-8004: Get agent capabilities
     * @param agentId The agent NFT token ID
     * @return Array of capability strings
     */
    function getCapabilities(uint256 agentId) external view override returns (string[] memory) {
        _requireOwned(agentId);
        return agentMetadata[agentId].capabilities;
    }
    
    /**
     * @notice ERC-8004: Check if agent has a specific capability
     * @param agentId The agent NFT token ID
     * @param capability The capability to check
     * @return Whether the agent has the capability
     */
    function hasCapability(uint256 agentId, string calldata capability) external view override returns (bool) {
        _requireOwned(agentId);
        string[] memory caps = agentMetadata[agentId].capabilities;
        
        for (uint256 i = 0; i < caps.length; i++) {
            if (keccak256(bytes(caps[i])) == keccak256(bytes(capability))) {
                return true;
            }
        }
        
        return false;
    }
    
    /**
     * @notice Get the execution address for an agent
     * @param tokenId The agent NFT token ID
     * @return The verified execution address
     */
    function getAgentExecutionAddress(uint256 tokenId) external view returns (address) {
        return agentMetadata[tokenId].agentExecutionAddress;
    }
    
    /**
     * @notice Get the revenue distributor for an agent
     * @param tokenId The agent NFT token ID
     * @return The revenue distributor contract address
     */
    function getRevenueDistributor(uint256 tokenId) external view returns (address) {
        return agentMetadata[tokenId].revenueDistributor;
    }
    
    /**
     * @notice Get complete metadata for an agent
     * @param tokenId The agent NFT token ID
     * @return metadata The complete agent metadata struct
     */
    function getAgentMetadata(uint256 tokenId) external view returns (AgentMetadata memory) {
        return agentMetadata[tokenId];
    }
    
    /**
     * @notice Override tokenURI to point to IPFS metadata
     * @param tokenId The agent NFT token ID
     * @return The IPFS URI for the token metadata
     */
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return string(abi.encodePacked("ipfs://", agentMetadata[tokenId].ipfsHash));
    }
    
    /**
     * @notice ERC-165: Interface support
     * @param interfaceId The interface identifier
     * @return Whether the interface is supported
     */
    function supportsInterface(bytes4 interfaceId) public view virtual override returns (bool) {
        return interfaceId == type(IERC8004).interfaceId || super.supportsInterface(interfaceId);
    }
}
