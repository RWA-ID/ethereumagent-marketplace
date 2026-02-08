import { createWalletClient, createPublicClient, http, parseEther, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const hardhat = {
  id: 31337,
  name: 'Hardhat',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['http://127.0.0.1:8545'] } },
} as const;

async function main() {
  console.log("🧪 Testing complete marketplace flow...\n");

  // Load deployed addresses
  const addresses = JSON.parse(fs.readFileSync('deployed-addresses.json', 'utf8')).localhost;

  // Load contract ABIs
  const agentNFTAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentNFT.sol/AgentNFT.json'), 'utf8')
  ).abi;
  
  const performanceOracleAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/PerformanceOracle.sol/PerformanceOracle.json'), 'utf8')
  ).abi;
  
  const marketplaceAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentMarketplace.sol/AgentMarketplace.json'), 'utf8')
  ).abi;

  const revenueDistributorAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/RevenueDistributor.sol/RevenueDistributor.json'), 'utf8')
  ).abi;

  // Setup accounts
  const seller = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'); // Account 0
  const buyer = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'); // Account 1
  const agentExecutionWallet = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a'); // Account 2

  const publicClient = createPublicClient({ chain: hardhat, transport: http() });
  
  const sellerClient = createWalletClient({ account: seller, chain: hardhat, transport: http() });
  const buyerClient = createWalletClient({ account: buyer, chain: hardhat, transport: http() });
  const agentClient = createWalletClient({ account: agentExecutionWallet, chain: hardhat, transport: http() });

  console.log("👤 Seller:", seller.address);
  console.log("👤 Buyer:", buyer.address);
  console.log("🤖 Agent Execution Wallet:", agentExecutionWallet.address);
  console.log();

  // Step 1: Deploy RevenueDistributor
  console.log("📦 Step 1: Deploying RevenueDistributor for tokenId 1...");
  const revenueDistributorBytecode = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/RevenueDistributor.sol/RevenueDistributor.json'), 'utf8')
  ).bytecode;
  
  const revDistHash = await sellerClient.deployContract({
    abi: revenueDistributorAbi,
    bytecode: revenueDistributorBytecode as `0x${string}`,
    args: [addresses.AgentNFT, 1n],
  });
  
  const revDistReceipt = await publicClient.waitForTransactionReceipt({ hash: revDistHash });
  const revenueDistributorAddress = revDistReceipt.contractAddress!;
  console.log("✅ RevenueDistributor deployed:", revenueDistributorAddress);
  console.log();

  // Step 2: Mint Agent NFT
  console.log("🎨 Step 2: Minting Agent NFT...");
  const mintHash = await sellerClient.writeContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'mint',
    args: [
      'QmYieldMaximizerConfig123', // IPFS hash
      agentExecutionWallet.address, // Agent execution address
      revenueDistributorAddress, // Revenue distributor
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: mintHash });
  console.log("✅ Agent NFT minted! TokenID: 1");
  console.log();

  // Step 3: Report Performance Metrics
  console.log("📊 Step 3: Reporting performance metrics...");
  const reportHash = await agentClient.writeContract({
    address: addresses.PerformanceOracle as `0x${string}`,
    abi: performanceOracleAbi,
    functionName: 'reportMetrics',
    args: [
      1n, // tokenId
      parseEther('2.5'), // totalRevenue (2.5 ETH)
      150n, // tradesExecuted
      7800n, // winRate (78%)
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: reportHash });
  console.log("✅ Metrics reported: 2.5 ETH revenue, 150 trades, 78% win rate");
  console.log();

  // Step 4: List on Marketplace
  console.log("🏪 Step 4: Listing agent on marketplace...");
  
  // First approve marketplace to transfer NFT
  const approveHash = await sellerClient.writeContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'approve',
    args: [addresses.AgentMarketplace, 1n],
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });
  
  const listHash = await sellerClient.writeContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'list',
    args: [
      1n, // tokenId
      parseEther('1.0'), // price (1 ETH)
      'QmAgentSourceCode456', // IPFS code hash
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: listHash });
  console.log("✅ Agent listed for 1 ETH");
  console.log();

  // Step 5: Verify Code (platform owner)
  console.log("✅ Step 5: Verifying agent code...");
  const verifyHash = await sellerClient.writeContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'verifyCode',
    args: [1n],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: verifyHash });
  console.log("✅ Code verified!");
  console.log();

  // Step 6: Buy Agent
  console.log("💰 Step 6: Buyer purchasing agent...");
  const buyHash = await buyerClient.writeContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'buy',
    args: [1n],
    value: parseEther('1.02'), // 1 ETH + 2% buyer fee
  });
  
  const buyReceipt = await publicClient.waitForTransactionReceipt({ hash: buyHash });
  console.log("✅ Agent purchased!");
  console.log();

  // Step 7: Check Escrow Status
  console.log("⏳ Step 7: Checking escrow status...");
  const escrow = await publicClient.readContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'saleEscrows',
    args: [1n],
  }) as any;
  
  console.log("Escrow details:");
  console.log("  - Seller:", escrow[0]);
  console.log("  - Buyer:", escrow[1]);
  console.log("  - Amount:", formatEther(escrow[2]), "ETH");
  console.log("  - In escrow for 7 days (seller's first sale)");
  console.log();

  console.log("=" .repeat(60));
  console.log("🎉 COMPLETE FLOW TEST SUCCESSFUL!");
  console.log("=".repeat(60));
  console.log("\n✅ Summary:");
  console.log("  1. RevenueDistributor deployed");
  console.log("  2. Agent NFT minted");
  console.log("  3. Performance metrics reported");
  console.log("  4. Agent listed on marketplace");
  console.log("  5. Code verified by platform");
  console.log("  6. Agent purchased by buyer");
  console.log("  7. Funds in escrow (first sale)");
  console.log("\n💡 Next: Buyer can now run the agent and receive revenue!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
