import { createWalletClient, createPublicClient, http, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log("🚀 Deploying to Sepolia Testnet...\n");

  if (!process.env.PRIVATE_KEY) {
    throw new Error("PRIVATE_KEY not found in .env file");
  }

  if (!process.env.SEPOLIA_RPC_URL) {
    throw new Error("SEPOLIA_RPC_URL not found in .env file");
  }

  const account = privateKeyToAccount(`0x${process.env.PRIVATE_KEY}` as `0x${string}`);

  const publicClient = createPublicClient({
    chain: sepolia,
    transport: http(process.env.SEPOLIA_RPC_URL),
  });

  const walletClient = createWalletClient({
    account,
    chain: sepolia,
    transport: http(process.env.SEPOLIA_RPC_URL),
  });

  console.log("📍 Deploying from account:", account.address);

  const balance = await publicClient.getBalance({ address: account.address });
  console.log("💰 Account balance:", formatEther(balance), "ETH");

  if (balance === 0n) {
    throw new Error("❌ Account has no ETH! Get Sepolia ETH from https://sepoliafaucet.com/");
  }

  console.log("\n" + "=".repeat(60));

  // Load compiled artifacts
  const agentNFTArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentNFT.sol/AgentNFT.json'), 'utf8')
  );

  const performanceOracleArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/PerformanceOracle.sol/PerformanceOracle.json'), 'utf8')
  );

  const marketplaceArtifact = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentMarketplace.sol/AgentMarketplace.json'), 'utf8')
  );

  // Deploy AgentNFT
  console.log("\n📦 Deploying AgentNFT...");
  const agentNFTHash = await walletClient.deployContract({
    abi: agentNFTArtifact.abi,
    bytecode: agentNFTArtifact.bytecode as `0x${string}`,
  });

  console.log("⏳ Transaction hash:", agentNFTHash);
  const agentNFTReceipt = await publicClient.waitForTransactionReceipt({ hash: agentNFTHash });
  const agentNFTAddress = agentNFTReceipt.contractAddress!;
  console.log("✅ AgentNFT deployed to:", agentNFTAddress);

  // Deploy PerformanceOracle
  console.log("\n📦 Deploying PerformanceOracle...");
  const performanceOracleHash = await walletClient.deployContract({
    abi: performanceOracleArtifact.abi,
    bytecode: performanceOracleArtifact.bytecode as `0x${string}`,
    args: [agentNFTAddress],
  });

  console.log("⏳ Transaction hash:", performanceOracleHash);
  const performanceOracleReceipt = await publicClient.waitForTransactionReceipt({ hash: performanceOracleHash });
  const performanceOracleAddress = performanceOracleReceipt.contractAddress!;
  console.log("✅ PerformanceOracle deployed to:", performanceOracleAddress);

  // Platform fee recipient - you can change this to ethereumagent.eth later
  const platformFeeRecipient = account.address;
  console.log("\n💰 Platform fee recipient:", platformFeeRecipient);

  // Deploy AgentMarketplace
  console.log("\n📦 Deploying AgentMarketplace...");
  const marketplaceHash = await walletClient.deployContract({
    abi: marketplaceArtifact.abi,
    bytecode: marketplaceArtifact.bytecode as `0x${string}`,
    args: [agentNFTAddress, performanceOracleAddress, platformFeeRecipient],
  });

  console.log("⏳ Transaction hash:", marketplaceHash);
  const marketplaceReceipt = await publicClient.waitForTransactionReceipt({ hash: marketplaceHash });
  const marketplaceAddress = marketplaceReceipt.contractAddress!;
  console.log("✅ AgentMarketplace deployed to:", marketplaceAddress);

  console.log("\n" + "=".repeat(60));
  console.log("🎉 SEPOLIA DEPLOYMENT COMPLETE!");
  console.log("=".repeat(60));
  console.log("\n📋 Contract Addresses:");
  console.log("   AgentNFT:           ", agentNFTAddress);
  console.log("   PerformanceOracle:  ", performanceOracleAddress);
  console.log("   AgentMarketplace:   ", marketplaceAddress);

  // Save addresses to file
  const deploymentData = {
    sepolia: {
      AgentNFT: agentNFTAddress,
      PerformanceOracle: performanceOracleAddress,
      AgentMarketplace: marketplaceAddress,
      deployedAt: new Date().toISOString(),
      deployer: account.address,
    }
  };

  const existingData = fs.existsSync('deployed-addresses.json')
    ? JSON.parse(fs.readFileSync('deployed-addresses.json', 'utf8'))
    : {};

  const updatedData = { ...existingData, ...deploymentData };
  fs.writeFileSync('deployed-addresses.json', JSON.stringify(updatedData, null, 2));

  console.log("\n💾 Addresses saved to deployed-addresses.json");
  
  console.log("\n📝 Next steps:");
  console.log("   1. Verify contracts on Etherscan:");
  console.log(`      npx hardhat verify --network sepolia ${agentNFTAddress}`);
  console.log(`      npx hardhat verify --network sepolia ${performanceOracleAddress} ${agentNFTAddress}`);
  console.log(`      npx hardhat verify --network sepolia ${marketplaceAddress} ${agentNFTAddress} ${performanceOracleAddress} ${platformFeeRecipient}`);
  console.log("\n   2. View on Sepolia Etherscan:");
  console.log(`      https://sepolia.etherscan.io/address/${agentNFTAddress}`);
  console.log(`      https://sepolia.etherscan.io/address/${performanceOracleAddress}`);
  console.log(`      https://sepolia.etherscan.io/address/${marketplaceAddress}`);
  console.log("=".repeat(60) + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
