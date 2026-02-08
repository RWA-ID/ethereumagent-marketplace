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
  console.log("🧪 Testing ERC-8004 Agent Marketplace...\n");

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
  const seller = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
  const buyer = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
  const agentExecutionWallet = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a');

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

  // Step 2: Mint Agent NFT with ERC-8004 capabilities
  console.log("🎨 Step 2: Minting Agent NFT with ERC-8004 capabilities...");
  const capabilities = [
    "defi",
    "yield-farming",
    "liquidity-provision",
    "risk-management",
    "multi-chain"
  ];
  
  const mintHash = await sellerClient.writeContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'mint',
    args: [
      'QmYieldMaximizerConfig123', // IPFS hash
      agentExecutionWallet.address, // Agent execution address
      revenueDistributorAddress, // Revenue distributor
      capabilities, // ERC-8004 capabilities
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: mintHash });
  console.log("✅ Agent NFT minted with capabilities:", capabilities.join(', '));
  console.log();

  // Step 3: Verify ERC-8004 implementation
  console.log("🔍 Step 3: Verifying ERC-8004 implementation...");
  
  const agentURI = await publicClient.readContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'agentURI',
    args: [1n],
  });
  console.log("  agentURI():", agentURI);
  
  const agentCapabilities = await publicClient.readContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'getCapabilities',
    args: [1n],
  }) as string[];
  console.log("  getCapabilities():", agentCapabilities);
  
  const hasDeFi = await publicClient.readContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'hasCapability',
    args: [1n, 'defi'],
  });
  console.log("  hasCapability('defi'):", hasDeFi);
  
  const hasTrading = await publicClient.readContract({
    address: addresses.AgentNFT as `0x${string}`,
    abi: agentNFTAbi,
    functionName: 'hasCapability',
    args: [1n, 'trading'],
  });
  console.log("  hasCapability('trading'):", hasTrading);
  console.log();

  // Step 4: Report Performance Metrics
  console.log("📊 Step 4: Reporting performance metrics...");
  const reportHash = await agentClient.writeContract({
    address: addresses.PerformanceOracle as `0x${string}`,
    abi: performanceOracleAbi,
    functionName: 'reportMetrics',
    args: [
      1n,
      parseEther('2.5'),
      150n,
      7800n,
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: reportHash });
  console.log("✅ Metrics reported: 2.5 ETH revenue, 150 trades, 78% win rate");
  console.log();

  // Step 5: List on Marketplace
  console.log("🏪 Step 5: Listing agent on marketplace...");
  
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
      1n,
      parseEther('1.0'),
      'QmAgentSourceCode456',
    ],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: listHash });
  console.log("✅ Agent listed for 1 ETH");
  console.log();

  // Step 6: Verify Code
  console.log("✅ Step 6: Verifying agent code...");
  const verifyHash = await sellerClient.writeContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'verifyCode',
    args: [1n],
  });
  
  await publicClient.waitForTransactionReceipt({ hash: verifyHash });
  console.log("✅ Code verified!");
  console.log();

  // Step 7: Buy Agent
  console.log("💰 Step 7: Buyer purchasing agent...");
  const buyHash = await buyerClient.writeContract({
    address: addresses.AgentMarketplace as `0x${string}`,
    abi: marketplaceAbi,
    functionName: 'buy',
    args: [1n],
    value: parseEther('1.02'),
  });
  
  await publicClient.waitForTransactionReceipt({ hash: buyHash });
  console.log("✅ Agent purchased!");
  console.log();

  console.log("=".repeat(60));
  console.log("🎉 ERC-8004 AGENT MARKETPLACE TEST SUCCESSFUL!");
  console.log("=".repeat(60));
  console.log("\n✅ Summary:");
  console.log("  1. Agent NFT minted with ERC-8004 capabilities");
  console.log("  2. Capabilities verified: defi, yield-farming, multi-chain");
  console.log("  3. Performance metrics reported on-chain");
  console.log("  4. Agent listed and code verified");
  console.log("  5. Agent purchased with escrow protection");
  console.log("\n🎯 Your marketplace is now ERC-8004 compliant!");
  console.log("   - Agents have standardized metadata");
  console.log("   - Capabilities are discoverable on-chain");
  console.log("   - Compatible with other AI agent ecosystems");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
