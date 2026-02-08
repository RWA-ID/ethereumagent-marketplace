import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const AgentMarketplaceModule = buildModule("AgentMarketplaceModule", (m) => {
  // Deploy AgentNFT first
  const agentNFT = m.contract("AgentNFT");

  // Deploy PerformanceOracle with AgentNFT address
  const performanceOracle = m.contract("PerformanceOracle", [agentNFT]);

  // Platform fee recipient - replace with your ethereumagent.eth ENS or address
  const platformFeeRecipient = m.getParameter(
    "platformFeeRecipient",
    "0x0000000000000000000000000000000000000000" // Placeholder - will be set during deployment
  );

  // Deploy AgentMarketplace
  const marketplace = m.contract("AgentMarketplace", [
    agentNFT,
    performanceOracle,
    platformFeeRecipient,
  ]);

  return { agentNFT, performanceOracle, marketplace };
});

export default AgentMarketplaceModule;
