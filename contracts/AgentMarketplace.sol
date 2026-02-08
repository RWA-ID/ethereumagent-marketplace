// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./AgentNFT.sol";
import "./PerformanceOracle.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AgentMarketplace
 * @notice Decentralized marketplace for buying/selling AI agent NFTs
 * @dev Includes escrow system for first 3 sales per seller
 */
contract AgentMarketplace is ReentrancyGuard, Ownable {
    AgentNFT public immutable agentNFT;
    PerformanceOracle public immutable performanceOracle;
    
    address public platformFeeRecipient; // ethereumagent.eth
    uint256 public listingFeePercent = 300;  // 3% (in basis points)
    uint256 public buyerFeePercent = 200;    // 2% (in basis points)
    
    uint256 public constant ESCROW_THRESHOLD = 3;
    uint256 public constant ESCROW_PERIOD = 7 days;
    uint256 public constant BASIS_POINTS = 10000;
    
    struct Listing {
        address seller;
        uint256 price;
        string ipfsCodeHash;    // IPFS hash of open-source agent code
        bool codeVerified;      // Set by platform after manual review
        uint256 listedAt;
        bool active;
    }
    
    struct Escrow {
        address seller;
        address buyer;
        uint256 amount;
        uint256 releaseTime;
        bool released;
        bool disputed;
    }
    
    // Mappings
    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Escrow) public saleEscrows;
    mapping(address => uint256) public sellerCompletedSales;
    
    // Events
    event ListingCreated(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 price,
        string ipfsCodeHash,
        uint256 timestamp
    );
    
    event ListingCancelled(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 timestamp
    );
    
    event CodeVerified(
        uint256 indexed tokenId,
        uint256 timestamp
    );
    
    event SaleExecuted(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 price,
        bool escrowed,
        uint256 timestamp
    );
    
    event SaleInEscrow(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 amount,
        uint256 releaseTime
    );
    
    event EscrowReleased(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 amount,
        uint256 timestamp
    );
    
    event EscrowDisputed(
        uint256 indexed tokenId,
        address indexed buyer,
        string reason,
        uint256 timestamp
    );
    
    event DisputeResolvedForBuyer(
        uint256 indexed tokenId,
        address indexed buyer,
        uint256 timestamp
    );
    
    event DisputeResolvedForSeller(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 timestamp
    );
    
    constructor(
        address _agentNFT,
        address _performanceOracle,
        address _platformFeeRecipient
    ) Ownable(msg.sender) {
        require(_agentNFT != address(0), "Invalid AgentNFT address");
        require(_performanceOracle != address(0), "Invalid Oracle address");
        require(_platformFeeRecipient != address(0), "Invalid fee recipient");
        
        agentNFT = AgentNFT(_agentNFT);
        performanceOracle = PerformanceOracle(_performanceOracle);
        platformFeeRecipient = _platformFeeRecipient;
    }
    
    /**
     * @notice List an agent NFT for sale
     * @param tokenId The agent NFT token ID
     * @param price Sale price in wei
     * @param ipfsCodeHash IPFS hash of the agent's open-source code
     */
    function list(
        uint256 tokenId,
        uint256 price,
        string calldata ipfsCodeHash
    ) external {
        require(agentNFT.ownerOf(tokenId) == msg.sender, "Not NFT owner");
        require(price > 0, "Price must be > 0");
        require(bytes(ipfsCodeHash).length > 0, "Empty code hash");
        require(!listings[tokenId].active, "Already listed");
        
        // Check that agent has recent performance data
        require(
            performanceOracle.hasRecentMetrics(tokenId),
            "No recent performance data"
        );
        
        // Transfer NFT to marketplace for escrow
        agentNFT.transferFrom(msg.sender, address(this), tokenId);
        
        listings[tokenId] = Listing({
            seller: msg.sender,
            price: price,
            ipfsCodeHash: ipfsCodeHash,
            codeVerified: false,
            listedAt: block.timestamp,
            active: true
        });
        
        emit ListingCreated(tokenId, msg.sender, price, ipfsCodeHash, block.timestamp);
    }
    
    /**
     * @notice Cancel a listing
     * @param tokenId The agent NFT token ID
     */
    function cancelListing(uint256 tokenId) external {
        Listing storage listing = listings[tokenId];
        require(listing.active, "Not listed");
        require(listing.seller == msg.sender, "Not seller");
        
        listing.active = false;
        
        // Return NFT to seller
        agentNFT.transferFrom(address(this), msg.sender, tokenId);
        
        emit ListingCancelled(tokenId, msg.sender, block.timestamp);
    }
    
    /**
     * @notice Verify agent code (only owner/platform)
     * @param tokenId The agent NFT token ID
     */
    function verifyCode(uint256 tokenId) external onlyOwner {
        require(listings[tokenId].active, "Not listed");
        listings[tokenId].codeVerified = true;
        emit CodeVerified(tokenId, block.timestamp);
    }
    
    /**
     * @notice Purchase an agent NFT
     * @param tokenId The agent NFT token ID
     */
    function buy(uint256 tokenId) external payable nonReentrant {
        Listing memory listing = listings[tokenId];
        require(listing.active, "Not listed");
        require(listing.codeVerified, "Code not verified");
        
        uint256 listingFee = (listing.price * listingFeePercent) / BASIS_POINTS;
        uint256 buyerFee = (listing.price * buyerFeePercent) / BASIS_POINTS;
        uint256 totalCost = listing.price + buyerFee;
        
        require(msg.value >= totalCost, "Insufficient payment");
        
        address seller = listing.seller;
        uint256 sellerProceeds = listing.price - listingFee;
        
        // Mark listing as inactive
        listings[tokenId].active = false;
        
        // Transfer NFT to buyer
        agentNFT.transferFrom(address(this), msg.sender, tokenId);
        
        // Check if seller needs escrow
        bool needsEscrow = sellerCompletedSales[seller] < ESCROW_THRESHOLD;
        
        if (needsEscrow) {
            // Create escrow
            saleEscrows[tokenId] = Escrow({
                seller: seller,
                buyer: msg.sender,
                amount: sellerProceeds,
                releaseTime: block.timestamp + ESCROW_PERIOD,
                released: false,
                disputed: false
            });
            
            emit SaleInEscrow(
                tokenId,
                seller,
                msg.sender,
                sellerProceeds,
                block.timestamp + ESCROW_PERIOD
            );
        } else {
            // Direct payment to seller (established reputation)
            (bool success, ) = payable(seller).call{value: sellerProceeds}("");
            require(success, "Seller payment failed");
            sellerCompletedSales[seller]++;
        }
        
        // Send fees to platform
        uint256 totalFees = listingFee + buyerFee;
        (bool feeSuccess, ) = payable(platformFeeRecipient).call{value: totalFees}("");
        require(feeSuccess, "Fee payment failed");
        
        // Refund excess
        if (msg.value > totalCost) {
            (bool refundSuccess, ) = payable(msg.sender).call{value: msg.value - totalCost}("");
            require(refundSuccess, "Refund failed");
        }
        
        emit SaleExecuted(tokenId, seller, msg.sender, listing.price, needsEscrow, block.timestamp);
    }
    
    /**
     * @notice Release escrow after period ends
     * @param tokenId The agent NFT token ID
     */
    function releaseEscrow(uint256 tokenId) external nonReentrant {
        Escrow storage escrow = saleEscrows[tokenId];
        require(!escrow.released, "Already released");
        require(!escrow.disputed, "Under dispute");
        require(block.timestamp >= escrow.releaseTime, "Escrow period not ended");
        
        escrow.released = true;
        sellerCompletedSales[escrow.seller]++;
        
        (bool success, ) = payable(escrow.seller).call{value: escrow.amount}("");
        require(success, "Release payment failed");
        
        emit EscrowReleased(tokenId, escrow.seller, escrow.amount, block.timestamp);
    }
    
    /**
     * @notice Dispute an escrow (buyer only, within escrow period)
     * @param tokenId The agent NFT token ID
     * @param reason Reason for dispute
     */
    function disputeEscrow(uint256 tokenId, string calldata reason) external {
        Escrow storage escrow = saleEscrows[tokenId];
        require(msg.sender == escrow.buyer, "Only buyer can dispute");
        require(!escrow.released, "Already released");
        require(block.timestamp < escrow.releaseTime, "Escrow period ended");
        
        escrow.disputed = true;
        
        emit EscrowDisputed(tokenId, escrow.buyer, reason, block.timestamp);
    }
    
    /**
     * @notice Resolve dispute (platform only)
     * @param tokenId The agent NFT token ID
     * @param favorBuyer True to refund buyer, false to pay seller
     */
    function resolveDispute(uint256 tokenId, bool favorBuyer) external onlyOwner nonReentrant {
        Escrow storage escrow = saleEscrows[tokenId];
        require(escrow.disputed, "No active dispute");
        require(!escrow.released, "Already released");
        
        escrow.released = true;
        
        if (favorBuyer) {
            // Refund buyer
            (bool success, ) = payable(escrow.buyer).call{value: escrow.amount}("");
            require(success, "Buyer refund failed");
            emit DisputeResolvedForBuyer(tokenId, escrow.buyer, block.timestamp);
        } else {
            // Pay seller
            sellerCompletedSales[escrow.seller]++;
            (bool success, ) = payable(escrow.seller).call{value: escrow.amount}("");
            require(success, "Seller payment failed");
            emit DisputeResolvedForSeller(tokenId, escrow.seller, block.timestamp);
        }
    }
    
    /**
     * @notice Update platform fee recipient
     * @param newRecipient New fee recipient address
     */
    function updateFeeRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "Invalid address");
        platformFeeRecipient = newRecipient;
    }
    
    /**
     * @notice Update fee percentages
     * @param newListingFee New listing fee in basis points
     * @param newBuyerFee New buyer fee in basis points
     */
    function updateFees(uint256 newListingFee, uint256 newBuyerFee) external onlyOwner {
        require(newListingFee <= 1000, "Listing fee too high"); // Max 10%
        require(newBuyerFee <= 1000, "Buyer fee too high"); // Max 10%
        listingFeePercent = newListingFee;
        buyerFeePercent = newBuyerFee;
    }
}
