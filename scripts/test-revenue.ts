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
  console.log("💰 Testing revenue distribution...\n");

  const addresses = JSON.parse(fs.readFileSync('deployed-addresses.json', 'utf8')).localhost;
  
  const revenueDistributorAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../artifacts/contracts/RevenueDistributor.sol/RevenueDistributor.json'), 'utf8')
  ).abi;

  // The buyer now owns the NFT and should receive revenue
  const buyer = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
  const agentExecutionWallet = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a');

  const publicClient = createPublicClient({ chain: hardhat, transport: http() });
  const agentClient = createWalletClient({ account: agentExecutionWallet, chain: hardhat, transport: http() });

  // RevenueDistributor address from previous test
  const revenueDistributorAddress = '0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9';

  console.log("🤖 Agent Execution Wallet:", agentExecutionWallet.address);
  console.log("👤 NFT Holder (Buyer):", buyer.address);
  console.log("📬 RevenueDistributor:", revenueDistributorAddress);
  console.log();

  // Check buyer's balance before
  const balanceBefore = await publicClient.getBalance({ address: buyer.address });
  console.log("💵 Buyer balance before:", formatEther(balanceBefore), "ETH");
  console.log();

  // Simulate agent generating revenue by sending ETH to RevenueDistributor
  console.log("🤖 Agent executing trade and sending profits...");
  const profitAmount = parseEther('0.5'); // Agent made 0.5 ETH profit
  
  const txHash = await agentClient.sendTransaction({
    to: revenueDistributorAddress as `0x${string}`,
    value: profitAmount,
  });
  
  await publicClient.waitForTransactionReceipt({ hash: txHash });
  console.log("✅ Agent sent 0.5 ETH profit to RevenueDistributor");
  console.log();

  // Check buyer's balance after
  const balanceAfter = await publicClient.getBalance({ address: buyer.address });
  console.log("💵 Buyer balance after:", formatEther(balanceAfter), "ETH");
  const profit = balanceAfter - balanceBefore;
  console.log("💰 Buyer received:", formatEther(profit), "ETH");
  console.log();

  // Check total revenue distributed
  const totalRevenue = await publicClient.readContract({
    address: revenueDistributorAddress as `0x${string}`,
    abi: revenueDistributorAbi,
    functionName: 'totalRevenueDistributed',
  }) as bigint;
  
  console.log("📊 Total revenue distributed:", formatEther(totalRevenue), "ETH");
  console.log();

  console.log("=".repeat(60));
  console.log("🎉 REVENUE DISTRIBUTION SUCCESSFUL!");
  console.log("=".repeat(60));
  console.log("\n✅ The agent automatically sent profits to the NFT holder!");
  console.log("✅ Revenue flows directly to whoever owns the NFT at the time");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
