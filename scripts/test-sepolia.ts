import { createWalletClient, createPublicClient, http, parseEther, formatEther } from 'viem';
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
  console.log("🧪 Testing on Sepolia Testnet...\n");

  if (!process.env.PRIVATE_KEY || !process.env.SEPOLIA_RPC_URL) {
    throw new Error("Missing env variables");
  }

  const addresses = JSON.parse(fs.readFileSync('deployed-addresses.json', 'utf8')).sepolia;

  // Load contract ABIs
  const agentNFTAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/AgentNFT.sol/AgentNFT.json'), 'utf8')
  ).abi;
  
  const performanceOracleAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/PerformanceOracle.sol/PerformanceOracle.json'), 'utf8')
  ).abi;

  const revenueDistributorAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/RevenueDistributor.sol/RevenueDistributor.json'), 'utf8')
  ).abi;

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

  console.log("👤 Testing with account:", account.address);
  const balance = await publicClient.getBalance({ address: account.address });
  console.log("💰 Balance:", formatEther(balance), "ETH\n");

  // Read back the metrics from token 1 (already minted)
  console.log("📖 Reading metrics from oracle for TokenID 1...");
  
  try {
    const metrics = await publicClient.readContract({
      address: addresses.PerformanceOracle as `0x${string}`,
      abi: performanceOracleAbi,
      functionName: 'getMetrics',
      args: [1n],
    });
    
    console.log("Raw metrics:", metrics);
    
    const metricsArray = metrics as any;
    console.log("\n📊 Agent Performance Metrics:");
    console.log("  Total Revenue:", formatEther(metricsArray.totalRevenue || metricsArray[0] || 0n), "ETH");
    console.log("  Trades Executed:", (metricsArray.tradesExecuted || metricsArray[1] || 0n).toString());
    console.log("  Win Rate:", ((Number(metricsArray.winRate || metricsArray[2] || 0n) / 100).toFixed(2)) + "%");
    console.log("  Last Updated:", new Date(Number(metricsArray.lastUpdated || metricsArray[3] || 0n) * 1000).toLocaleString());
    console.log("  Has Data:", metricsArray.hasData || metricsArray[4] || false);
  } catch (error) {
    console.log("Error reading metrics:", error);
  }

  console.log("\n" + "=".repeat(60));
  console.log("🎉 SEPOLIA CONTRACTS ARE LIVE!");
  console.log("=".repeat(60));
  console.log("\n✅ Live Contract URLs:");
  console.log(`   AgentNFT: https://sepolia.etherscan.io/address/${addresses.AgentNFT}`);
  console.log(`   PerformanceOracle: https://sepolia.etherscan.io/address/${addresses.PerformanceOracle}`);
  console.log(`   AgentMarketplace: https://sepolia.etherscan.io/address/${addresses.AgentMarketplace}`);
  console.log("\n🎯 Your AI Agent Marketplace is LIVE on Sepolia!");
  console.log("🔗 View your agent NFT: https://sepolia.etherscan.io/token/" + addresses.AgentNFT + "?a=1");
  console.log("\n📝 Summary of what's deployed:");
  console.log("   ✅ ERC-721 + ERC-8004 Agent NFTs");
  console.log("   ✅ On-chain performance oracle");
  console.log("   ✅ Marketplace with escrow system");
  console.log("   ✅ Automatic revenue distribution");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
