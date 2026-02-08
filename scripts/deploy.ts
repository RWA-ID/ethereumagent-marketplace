import hre from "hardhat";
import { parseEther, formatEther } from "viem";

async function main() {
  console.log("🚀 Starting deployment...\n");

  // Get the public client and wallet client
  const publicClient = await hre.viem.getPublicClient();
  const [deployer] = await hre.viem.getWalletClients();
  
  console.log("Deploying contracts with account:", deployer.account.address);

  const balance = await publicClient.getBalance({ address: deployer.account.address });
  console.log("Account balance:", formatEther(balance), "ETH\n");

  // Deploy AgentNFT
  console.log("📦 Deploying AgentNFT...");
  const agentNFT = await hre.viem.deployContract("AgentNFT");
  console.log("✅ AgentNFT deployed to:", agentNFT.address);

  // Deploy PerformanceOracle
  console.log("\n📦 Deploying PerformanceOracle...");
  const performanceOracle = await hre.viem.deployContract("PerformanceOracle", [
    agentNFT.address,
  ]);
  console.log("✅ PerformanceOracle deployed to:", performanceOracle.address);

  // Platform fee recipient
  const platformFeeRecipient = deployer.account.address;
  console.log("\n💰 Platform fee recipient:", platformFeeRecipient);

  // Deploy AgentMarketplace
  console.log("\n📦 Deploying AgentMarketplace...");
  const marketplace = await hre.viem.deployContract("AgentMarketplace", [
    agentNFT.address,
    performanceOracle.address,
    platformFeeRecipient,
  ]);
  console.log("✅ AgentMarketplace deployed to:", marketplace.address);

  // Deploy a sample RevenueDistributor
  console.log("\n📦 Deploying sample RevenueDistributor...");
  const sampleTokenId = 1n;
  const revenueDistributor = await hre.viem.deployContract("RevenueDistributor", [
    agentNFT.address,
    sampleTokenId,
  ]);
  console.log("✅ RevenueDistributor deployed to:", revenueDistributor.address);

  console.log("\n" + "=".repeat(60));
  console.log("🎉 DEPLOYMENT COMPLETE!");
  console.log("=".repeat(60));
  console.log("\n📋 Contract Addresses:");
  console.log("   AgentNFT:           ", agentNFT.address);
  console.log("   PerformanceOracle:  ", performanceOracle.address);
  console.log("   AgentMarketplace:   ", marketplace.address);
  console.log("   RevenueDistributor: ", revenueDistributor.address);
  console.log("\n💡 Next steps:");
  console.log("   1. Verify contracts on block explorer");
  console.log("   2. Update platformFeeRecipient to ethereumagent.eth");
  console.log("   3. Test minting and listing an agent");
  console.log("=".repeat(60) + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
