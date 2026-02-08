import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createWalletClient, createPublicClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define Hardhat local chain
const hardhat = {
  id: 31337,
  name: 'Hardhat',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['http://127.0.0.1:8545'] },
  },
} as const;

async function main() {
  console.log("🚀 Starting deployment...\n");

  // Compile contracts
  console.log("Compiling contracts...");
  execSync('npx hardhat compile', { stdio: 'inherit' });

  // Use hardhat's first test account
  const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');

  const publicClient = createPublicClient({
    chain: hardhat,
    transport: http(),
  });

  const walletClient = createWalletClient({
    account,
    chain: hardhat,
    transport: http(),
  });

  console.log("Deploying with account:", account.address);

  // Read compiled artifacts
  const agentNFTArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentNFT.sol/AgentNFT.json'), 'utf8')
  );

  // Deploy AgentNFT
  console.log("\n📦 Deploying AgentNFT...");
  const agentNFTHash = await walletClient.deployContract({
    abi: agentNFTArtifact.abi,
    bytecode: agentNFTArtifact.bytecode as `0x${string}`,
  });

  const agentNFTReceipt = await publicClient.waitForTransactionReceipt({ hash: agentNFTHash });
  const agentNFTAddress = agentNFTReceipt.contractAddress!;
  console.log("✅ AgentNFT deployed to:", agentNFTAddress);

  // Deploy PerformanceOracle
  const performanceOracleArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/PerformanceOracle.sol/PerformanceOracle.json'), 'utf8')
  );

  console.log("\n📦 Deploying PerformanceOracle...");
  const performanceOracleHash = await walletClient.deployContract({
    abi: performanceOracleArtifact.abi,
    bytecode: performanceOracleArtifact.bytecode as `0x${string}`,
    args: [agentNFTAddress],
  });

  const performanceOracleReceipt = await publicClient.waitForTransactionReceipt({ hash: performanceOracleHash });
  const performanceOracleAddress = performanceOracleReceipt.contractAddress!;
  console.log("✅ PerformanceOracle deployed to:", performanceOracleAddress);

  // Deploy AgentMarketplace
  const marketplaceArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentMarketplace.sol/AgentMarketplace.json'), 'utf8')
  );

  const platformFeeRecipient = account.address;
  console.log("\n💰 Platform fee recipient:", platformFeeRecipient);

  console.log("\n📦 Deploying AgentMarketplace...");
  const marketplaceHash = await walletClient.deployContract({
    abi: marketplaceArtifact.abi,
    bytecode: marketplaceArtifact.bytecode as `0x${string}`,
    args: [agentNFTAddress, performanceOracleAddress, platformFeeRecipient],
  });

  const marketplaceReceipt = await publicClient.waitForTransactionReceipt({ hash: marketplaceHash });
  const marketplaceAddress = marketplaceReceipt.contractAddress!;
  console.log("✅ AgentMarketplace deployed to:", marketplaceAddress);

  console.log("\n" + "=".repeat(60));
  console.log("🎉 DEPLOYMENT COMPLETE!");
  console.log("=".repeat(60));
  console.log("\n📋 Contract Addresses:");
  console.log("   AgentNFT:           ", agentNFTAddress);
  console.log("   PerformanceOracle:  ", performanceOracleAddress);
  console.log("   AgentMarketplace:   ", marketplaceAddress);
  console.log("=".repeat(60) + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
