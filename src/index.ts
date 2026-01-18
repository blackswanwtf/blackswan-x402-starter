/**
 * BlackSwan x402 Starter Client
 *
 * A reference implementation CLI client for accessing BlackSwan's smart agent
 * analysis offerings via the x402 payment protocol on Base Mainnet.
 *
 * This client demonstrates:
 * - x402 payment flow (request -> 402 -> sign -> pay -> receive)
 * - EIP-712 typed data signing for USDC payments
 * - Beautiful terminal output with agent analysis display
 * - JSON export functionality for saving analysis results
 *
 * Usage:
 *   npm start              # Start the interactive CLI
 *   npm run dev            # Build and run in one command
 *
 * @author BlackSwan
 * @license MIT
 */

import { randomBytes } from "crypto";
import { Wallet } from "ethers";
import { writeFileSync } from "fs";
import { join } from "path";
import dotenv from "dotenv";
import readline from "readline";

// Load environment variables from .env file
dotenv.config();

// =============================================================================
// Configuration
// =============================================================================

/**
 * BlackSwan x402 API Gateway URL (Production)
 * This is the public endpoint for accessing BlackSwan smart agents via x402.
 */
const SERVER_URL = "https://x402.blackswan.wtf";

/**
 * Base Mainnet chain ID for EIP-712 signing
 */
const CHAIN_ID = 8453;

/**
 * USDC token contract address on Base Mainnet
 */
const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

/**
 * User's wallet private key from environment (raw value)
 * This wallet must have USDC on Base Mainnet to pay for agent queries.
 */
const RAW_WALLET_PRIVATE_KEY = process.env.WALLET_PRIVATE_KEY;

// =============================================================================
// Private Key Utilities
// =============================================================================

/**
 * Normalize a private key to ensure it has the 0x prefix.
 * Handles keys with or without the prefix, and normalizes to lowercase.
 *
 * @param key - Private key string (with or without 0x prefix)
 * @returns Normalized key with 0x prefix in lowercase
 */
function normalizePrivateKey(key: string): string {
  const trimmed = key.trim();
  // Remove 0x/0X prefix if present, then add it back consistently
  const withoutPrefix = trimmed.replace(/^0x/i, "");
  return `0x${withoutPrefix.toLowerCase()}`;
}

/**
 * Validate that a private key is properly formatted.
 * Checks for correct length and hexadecimal characters.
 *
 * @param key - Private key to validate (should already be normalized with 0x prefix)
 * @returns Object with valid boolean and optional error message
 */
function validatePrivateKey(key: string): { valid: boolean; error?: string } {
  // Remove 0x prefix for validation
  const hexPart = key.replace(/^0x/i, "");

  // Check length (should be 64 hex characters = 32 bytes)
  if (hexPart.length !== 64) {
    return {
      valid: false,
      error: `Private key must be 64 hex characters (got ${hexPart.length}). Check that you copied the full key.`,
    };
  }

  // Check for valid hex characters
  if (!/^[0-9a-fA-F]+$/.test(hexPart)) {
    return {
      valid: false,
      error:
        "Private key contains invalid characters. Must only contain hex characters (0-9, a-f).",
    };
  }

  return { valid: true };
}

/**
 * Available BlackSwan smart agents with their descriptions and pricing.
 * Each agent provides specialized risk intelligence:
 *
 * - flare: Early warning system for risk signals before events materialize
 * - core: Comprehensive market state synthesis from multiple data sources
 * - crisis: Real-time crisis detection for operational safety
 * - world-pulse: Global event monitoring outside crypto markets
 * - horizon: 7-day trend analysis and emerging pattern detection
 * - trade-economic: Trade policy, tariffs, and sanctions monitoring
 */
const AGENTS = {
  flare: { name: "Flare", desc: "Precursor Detection", price: "$0.01" },
  core: { name: "Core", desc: "State Synthesis", price: "$0.03" },
  crisis: { name: "Crisis", desc: "Crisis Intelligence", price: "$0.01" },
  "world-pulse": { name: "World Pulse", desc: "World Events", price: "$0.03" },
  horizon: { name: "Horizon", desc: "Trend Detection", price: "$0.01" },
  "trade-economic": {
    name: "Trade & Economic",
    desc: "Policy Monitor",
    price: "$0.01",
  },
} as const;

type AgentId = keyof typeof AGENTS;

/**
 * EIP-712 type definitions for USDC's transferWithAuthorization function.
 * This allows gasless token transfers with a signed authorization.
 */
const TRANSFER_AUTH_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};

// =============================================================================
// Terminal Styling
// =============================================================================

/**
 * ANSI escape codes for terminal colors and formatting.
 * Used throughout the CLI for beautiful, readable output.
 */
const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  bgBlue: "\x1b[44m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgRed: "\x1b[41m",
};

/**
 * Unicode box-drawing characters for creating bordered UI elements.
 */
const box = {
  tl: "\u250c",
  tr: "\u2510",
  bl: "\u2514",
  br: "\u2518",
  h: "\u2500",
  v: "\u2502",
  lt: "\u251c",
  rt: "\u2524",
  tt: "\u252c",
  bt: "\u2534",
  cross: "\u253c",
};

/**
 * Apply terminal color/formatting to text.
 * @param color - Color key from the colors object
 * @param text - Text to colorize
 * @returns Colored text string with reset code
 */
function c(color: keyof typeof colors, text: string): string {
  return `${colors[color]}${text}${colors.reset}`;
}

/**
 * Draw a bordered box with a title and content lines.
 * Creates a visually distinct section in the terminal output.
 *
 * @param title - Box title displayed in the top border
 * @param content - Array of content lines to display inside
 * @param width - Total box width in characters (default: 70)
 * @returns Formatted box string
 */
function drawBox(title: string, content: string[], width = 70): string {
  const lines: string[] = [];
  const innerWidth = width - 2;

  // Top border with centered title
  const titlePadded = ` ${title} `;
  const leftPad = Math.floor((innerWidth - titlePadded.length) / 2);
  const rightPad = innerWidth - titlePadded.length - leftPad;
  lines.push(
    c(
      "cyan",
      box.tl +
        box.h.repeat(leftPad) +
        c("bold", titlePadded) +
        box.h.repeat(rightPad) +
        box.tr
    )
  );

  // Content lines with padding
  for (const line of content) {
    // Strip ANSI codes for length calculation
    const stripped = line.replace(/\x1b\[[0-9;]*m/g, "");
    const padding = innerWidth - stripped.length;
    lines.push(
      c("cyan", box.v) +
        " " +
        line +
        " ".repeat(Math.max(0, padding - 1)) +
        c("cyan", box.v)
    );
  }

  // Bottom border
  lines.push(c("cyan", box.bl + box.h.repeat(innerWidth) + box.br));

  return lines.join("\n");
}

/**
 * Create an animated spinner for async operations.
 * Shows visual feedback while waiting for network requests.
 *
 * @param text - Status message to display next to spinner
 * @returns Object with stop() method to finalize the spinner
 */
function spinner(text: string): {
  stop: (success: boolean, result?: string) => void;
} {
  const frames = [
    "\u280b",
    "\u2819",
    "\u2839",
    "\u2838",
    "\u283c",
    "\u2834",
    "\u2826",
    "\u2827",
    "\u2807",
    "\u280f",
  ];
  let i = 0;
  const interval = setInterval(() => {
    process.stdout.write(`\r${c("cyan", frames[i])} ${text}`);
    i = (i + 1) % frames.length;
  }, 80);

  return {
    stop: (success: boolean, result?: string) => {
      clearInterval(interval);
      const icon = success ? c("green", "\u2713") : c("red", "\u2717");
      process.stdout.write(
        `\r${icon} ${text}${result ? ` ${c("dim", result)}` : ""}\n`
      );
    },
  };
}

/**
 * Print the BlackSwan ASCII art banner header.
 * Displays the iconic BlackSwan logo at CLI startup.
 */
function printHeader(): void {
  console.log("\n");
  console.log(
    c(
      "cyan",
      "  \u2588\u2588\u2588\u2588\u2588\u2588\u2557 \u2588\u2588\u2557      \u2588\u2588\u2588\u2588\u2588\u2557  \u2588\u2588\u2588\u2588\u2588\u2588\u2557\u2588\u2588\u2557  \u2588\u2588\u2557\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2557\u2588\u2588\u2557    \u2588\u2588\u2557 \u2588\u2588\u2588\u2588\u2588\u2557 \u2588\u2588\u2588\u2557   \u2588\u2588\u2557"
    )
  );
  console.log(
    c(
      "cyan",
      "  \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2551     \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2554\u2550\u2550\u2550\u2550\u255d\u2588\u2588\u2551 \u2588\u2588\u2554\u255d\u2588\u2588\u2554\u2550\u2550\u2550\u2550\u255d\u2588\u2588\u2551    \u2588\u2588\u2551\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2588\u2588\u2557  \u2588\u2588\u2551"
    )
  );
  console.log(
    c(
      "cyan",
      "  \u2588\u2588\u2588\u2588\u2588\u2588\u2554\u255d\u2588\u2588\u2551     \u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2551     \u2588\u2588\u2588\u2588\u2588\u2554\u255d \u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2557\u2588\u2588\u2551 \u2588\u2557 \u2588\u2588\u2551\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2554\u2588\u2588\u2557 \u2588\u2588\u2551"
    )
  );
  console.log(
    c(
      "cyan",
      "  \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2551     \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2551     \u2588\u2588\u2554\u2550\u2588\u2588\u2557 \u255a\u2550\u2550\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2551\u2588\u2588\u2588\u2557\u2588\u2588\u2551\u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2551\u255a\u2588\u2588\u2557\u2588\u2588\u2551"
    )
  );
  console.log(
    c(
      "cyan",
      "  \u2588\u2588\u2588\u2588\u2588\u2588\u2554\u255d\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2557\u2588\u2588\u2551  \u2588\u2588\u2551\u255a\u2588\u2588\u2588\u2588\u2588\u2588\u2557\u2588\u2588\u2551  \u2588\u2588\u2557\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u255a\u2588\u2588\u2588\u2554\u2588\u2588\u2588\u2554\u255d\u2588\u2588\u2551  \u2588\u2588\u2551\u2588\u2588\u2551 \u255a\u2588\u2588\u2588\u2588\u2551"
    )
  );
  console.log(
    c(
      "cyan",
      "  \u255a\u2550\u2550\u2550\u2550\u2550\u255d \u255a\u2550\u2550\u2550\u2550\u2550\u2550\u255d\u255a\u2550\u255d  \u255a\u2550\u255d \u255a\u2550\u2550\u2550\u2550\u2550\u255d\u255a\u2550\u255d  \u255a\u2550\u255d\u255a\u2550\u2550\u2550\u2550\u2550\u2550\u255d \u255a\u2550\u2550\u255d\u255a\u2550\u2550\u255d \u255a\u2550\u255d  \u255a\u2550\u255d\u255a\u2550\u255d  \u255a\u2550\u2550\u2550\u255d"
    )
  );
  console.log(c("dim", "                               x402 Starter Client"));
  console.log("");
}

/**
 * Print a numbered step header for the payment flow visualization.
 *
 * @param num - Step number (1, 2, 3, etc.)
 * @param title - Step title
 * @param desc - Optional step description
 */
function printStep(num: number, title: string, desc?: string): void {
  console.log(
    `\n${c("bgBlue", ` STEP ${num} `)} ${c("bold", title)}${
      desc ? c("dim", ` - ${desc}`) : ""
    }`
  );
  console.log(c("dim", "\u2500".repeat(68)));
}

// =============================================================================
// Type Definitions
// =============================================================================

/**
 * x402 payment requirements returned in 402 response.
 * Defines how much to pay, to whom, and on which network.
 */
interface PaymentRequirements {
  scheme: string;
  network: string;
  asset: string;
  payTo: string;
  amount?: string;
  maxAmountRequired?: string;
  price?: string;
  maxTimeoutSeconds: number;
  resource?: string;
  description?: string;
  extra?: { name?: string; version?: string; networkCAIP2?: string };
}

/**
 * Full 402 Payment Required response structure.
 * Contains payment options and optional bazaar metadata.
 */
interface PaymentRequired {
  x402Version: number;
  accepts: PaymentRequirements[];
  extensions?: {
    bazaar?: {
      info?: {
        input?: unknown;
        output?: unknown;
      };
      schema?: unknown;
    };
    [key: string]: unknown;
  };
  error?: string;
}

/**
 * Response from a smart agent after successful payment.
 */
interface AgentResponse {
  success: boolean;
  data?: Record<string, unknown>;
  settlement?: {
    success: boolean;
    transaction?: string;
    network?: string;
    payer?: string;
  } | null;
  error?: string;
}

/**
 * Health check response from the x402 gateway.
 */
interface HealthResponse {
  status: string;
  service: string;
  version: string;
  x402Version: number;
  payment: {
    address: string;
    network: string;
    facilitator: string;
  };
  agents: Record<
    string,
    { name: string; price: string; priceInMicroUnits: string }
  >;
}

/**
 * Structure for exported analysis JSON files.
 */
interface ExportedAnalysis {
  agent: string;
  agentName: string;
  timestamp: string;
  settlement: {
    transaction: string | null;
    network: string;
    explorer: string | null;
    amount: string;
  };
  analysis: Record<string, unknown>;
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Generate a cryptographically secure random nonce for EIP-712 signing.
 * Each payment authorization must have a unique nonce.
 *
 * @returns 32-byte hex nonce prefixed with "0x"
 */
function generateNonce(): string {
  return `0x${randomBytes(32).toString("hex")}`;
}

/**
 * Extract chain ID from network identifier string.
 * Handles both CAIP-2 format (eip155:8453) and simple names (base).
 *
 * @param network - Network identifier from payment requirements
 * @param networkCAIP2 - Optional explicit CAIP-2 identifier
 * @returns Numeric chain ID (defaults to Base Mainnet: 8453)
 */
function getChainId(network: string, networkCAIP2?: string): number {
  if (networkCAIP2?.startsWith("eip155:")) {
    return parseInt(networkCAIP2.split(":")[1], 10);
  }
  if (network.startsWith("eip155:")) {
    return parseInt(network.split(":")[1], 10);
  }
  if (network === "base") {
    return 8453;
  }
  return CHAIN_ID;
}

/**
 * Format USDC micro-units (6 decimals) as human-readable dollar string.
 *
 * @param microUnits - Amount in USDC micro-units (1 USDC = 1,000,000 micro-units)
 * @returns Formatted string like "$0.01 USDC"
 */
function formatUSDC(microUnits: string): string {
  const dollars = parseInt(microUnits, 10) / 1000000;
  return `$${dollars.toFixed(2)} USDC`;
}

/**
 * Truncate an Ethereum address for display (0x1234...abcd format).
 *
 * @param addr - Full 42-character Ethereum address
 * @returns Truncated address showing first 6 and last 4 characters
 */
function truncateAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/**
 * Truncate a transaction hash for display.
 *
 * @param tx - Full 66-character transaction hash
 * @returns Truncated hash showing first 10 and last 8 characters
 */
function truncateTx(tx: string): string {
  return `${tx.slice(0, 10)}...${tx.slice(-8)}`;
}

/**
 * Create the payment payload with EIP-712 signature for x402 payment.
 * Signs a transferWithAuthorization message that allows the facilitator
 * to transfer USDC from the user's wallet.
 *
 * @param paymentRequired - 402 response with payment requirements
 * @param wallet - Ethers wallet instance for signing
 * @returns Payment payload to send in PAYMENT-SIGNATURE header
 */
async function createPaymentPayload(
  paymentRequired: PaymentRequired,
  wallet: Wallet
): Promise<unknown> {
  const requirement = paymentRequired.accepts[0];

  // Handle different price formats from server
  let paymentAmount: string;
  if (requirement.amount) {
    paymentAmount = requirement.amount;
  } else if (requirement.maxAmountRequired) {
    paymentAmount = requirement.maxAmountRequired;
  } else if (requirement.price) {
    // Convert price string like "$0.01" to micro-units
    const priceMatch = requirement.price.match(/\$?([\d.]+)/);
    if (priceMatch) {
      paymentAmount = String(Math.round(parseFloat(priceMatch[1]) * 1000000));
    } else {
      throw new Error("Invalid price format");
    }
  } else {
    throw new Error("No payment amount found in requirements");
  }

  // Build authorization message
  const now = Math.floor(Date.now() / 1000);
  const authorization = {
    from: wallet.address,
    to: requirement.payTo,
    value: paymentAmount,
    validAfter: "0",
    validBefore: String(now + (requirement.maxTimeoutSeconds || 600)),
    nonce: generateNonce(),
  };

  // Determine chain ID from network
  const chainId = getChainId(
    requirement.network,
    requirement.extra?.networkCAIP2
  );

  // EIP-712 domain for USDC contract
  const domain = {
    name: requirement.extra?.name || "USD Coin",
    version: requirement.extra?.version || "2",
    chainId,
    verifyingContract: requirement.asset,
  };

  // Sign the typed data
  const signature = await wallet.signTypedData(
    domain,
    TRANSFER_AUTH_TYPES,
    authorization
  );

  // Build network in CAIP-2 format
  const networkCAIP2 = requirement.network.includes(":")
    ? requirement.network
    : `eip155:${chainId}`;

  // Return complete payment payload
  return {
    x402Version: paymentRequired.x402Version ?? 2,
    resource: {
      description: requirement.description || "BlackSwan Smart Agent Analysis",
      mimeType: "application/json",
    },
    accepted: {
      scheme: requirement.scheme,
      network: networkCAIP2,
      asset: requirement.asset,
      payTo: requirement.payTo,
      amount: paymentAmount,
      maxTimeoutSeconds: requirement.maxTimeoutSeconds || 600,
      extra: {
        name: requirement.extra?.name || "USD Coin",
        version: requirement.extra?.version || "2",
      },
    },
    payload: {
      signature,
      authorization,
    },
  };
}

// =============================================================================
// BlackSwan Client
// =============================================================================

/**
 * BlackSwan x402 API Client
 *
 * Handles communication with the BlackSwan x402 gateway, including:
 * - Health checks and server connectivity
 * - x402 payment flow (402 -> sign -> pay)
 * - Agent response formatting and display
 * - JSON export functionality
 */
class BlackSwanClient {
  private wallet?: Wallet;
  private serverUrl: string;

  /**
   * Create a new BlackSwan client instance.
   *
   * @param privateKey - Optional wallet private key for signing payments
   */
  constructor(privateKey?: string) {
    if (privateKey) {
      this.wallet = new Wallet(privateKey);
    }
    this.serverUrl = SERVER_URL;
  }

  /**
   * Get the connected wallet address, if configured.
   */
  getWalletAddress(): string | undefined {
    return this.wallet?.address;
  }

  /**
   * Check server health and connectivity.
   * Also retrieves available agents and their pricing.
   *
   * @returns Health response or null if connection failed
   */
  async checkHealth(): Promise<HealthResponse | null> {
    const spin = spinner("Connecting to BlackSwan x402 gateway...");

    try {
      const response = await fetch(`${this.serverUrl}/health`);
      const data = (await response.json()) as HealthResponse;

      if (response.ok && data.status === "healthy") {
        spin.stop(true, "Connected");
        return data;
      } else {
        spin.stop(false, "Server unhealthy");
        return null;
      }
    } catch (error) {
      spin.stop(
        false,
        error instanceof Error ? error.message : "Connection failed"
      );
      return null;
    }
  }

  /**
   * Query a smart agent with full payment flow.
   * Returns the analysis data for potential JSON export.
   *
   * Flow:
   * 1. Send initial request (receives 402)
   * 2. Parse payment requirements
   * 3. Sign EIP-712 payment authorization
   * 4. Resend with payment signature
   * 5. Display and return analysis
   *
   * @param agent - Agent ID to query
   * @returns Analysis result for export, or null if failed
   */
  async queryAgent(
    agent: AgentId
  ): Promise<{ response: AgentResponse; amount: string; txHash: string | null } | null> {
    const agentInfo = AGENTS[agent];
    const endpoint = `${this.serverUrl}/smart-agents/${agent}`;

    // Display query header
    console.log(
      drawBox(`${agentInfo.name} Agent Query`, [
        `${c("dim", "Agent:")}    ${c("bold", agentInfo.name)} ${c(
          "dim",
          `(${agentInfo.desc})`
        )}`,
        `${c("dim", "Price:")}    ${c("yellow", agentInfo.price)}`,
        `${c("dim", "Endpoint:")} ${c("blue", `POST /smart-agents/${agent}`)}`,
      ])
    );

    // Step 1: Send initial request (no payment)
    printStep(1, "Initial Request", "Sending request without payment");

    const spin1 = spinner("Sending request...");

    let initialResponse: Response;
    try {
      initialResponse = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch (error) {
      spin1.stop(false, "Network error");
      console.log(
        c(
          "red",
          `   Error: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        )
      );
      return null;
    }

    // Process response
    if (initialResponse.status === 402) {
      spin1.stop(true, `HTTP ${c("yellow", "402")} Payment Required`);

      // Parse 402 response - SDK puts payment info in PAYMENT-REQUIRED header as base64
      let paymentRequired: PaymentRequired;
      const paymentHeader = initialResponse.headers.get("payment-required");

      if (paymentHeader) {
        try {
          const decoded = Buffer.from(paymentHeader, "base64").toString(
            "utf-8"
          );
          paymentRequired = JSON.parse(decoded);
        } catch {
          paymentRequired = (await initialResponse.json()) as PaymentRequired;
        }
      } else {
        paymentRequired = (await initialResponse.json()) as PaymentRequired;
      }

      const requirement = paymentRequired.accepts?.[0];

      if (!requirement) {
        console.log(
          c("red", "   Error: No payment requirements found in response")
        );
        return null;
      }

      // Step 2: Display payment details
      printStep(2, "Payment Required", "Review payment details");

      const amount =
        requirement.amount ||
        requirement.maxAmountRequired ||
        (requirement.price
          ? String(
              Math.round(
                parseFloat(requirement.price.replace("$", "")) * 1000000
              )
            )
          : "0");

      console.log(
        `\n   ${c("yellow", "\u26a1")} ${c("bold", "Payment Details")}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} Network:  ${c(
          "cyan",
          requirement.network
        )}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} Amount:   ${c(
          "green",
          formatUSDC(amount)
        )}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} Pay To:   ${c("blue", requirement.payTo)}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} Timeout:  ${c(
          "dim",
          `${requirement.maxTimeoutSeconds}s`
        )}`
      );
      console.log(
        `   ${c("dim", "\u2514\u2500")} x402 Ver: ${c(
          "dim",
          String(paymentRequired.x402Version)
        )}`
      );

      // Check for wallet
      if (!this.wallet) {
        console.log(`\n   ${c("red", "\u2717")} No wallet configured`);
        console.log(
          c("dim", "     Set WALLET_PRIVATE_KEY in .env to enable payments")
        );
        return null;
      }

      // Step 3: Sign payment
      printStep(3, "Sign Payment", "Creating EIP-712 signature");

      const spin2 = spinner("Signing payment authorization...");

      let paymentPayload: unknown;
      try {
        paymentPayload = await createPaymentPayload(
          paymentRequired,
          this.wallet
        );
        spin2.stop(true, "Signature created");
      } catch (error) {
        spin2.stop(false, "Signing failed");
        console.log(
          c(
            "red",
            `   Error: ${error instanceof Error ? error.message : "Unknown"}`
          )
        );
        return null;
      }

      console.log(
        `\n   ${c("cyan", "\ud83d\udd10")} ${c("bold", "EIP-712 Signature")}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} From:  ${c("blue", this.wallet.address)}`
      );
      console.log(
        `   ${c("dim", "\u251c\u2500")} To:    ${c("blue", requirement.payTo)}`
      );
      console.log(
        `   ${c("dim", "\u2514\u2500")} Value: ${c("green", formatUSDC(amount))}`
      );

      // Step 4: Submit with payment
      printStep(4, "Submit Payment", "Sending request with payment signature");

      const spin3 = spinner("Processing payment and fetching analysis...");

      let paidResponse: Response;
      try {
        // Encode payment payload as base64 for PAYMENT-SIGNATURE header (x402 v2 format)
        const paymentSignature = Buffer.from(
          JSON.stringify(paymentPayload)
        ).toString("base64");

        paidResponse = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "PAYMENT-SIGNATURE": paymentSignature,
          },
          body: JSON.stringify({}),
        });
      } catch (error) {
        spin3.stop(false, "Network error");
        return null;
      }

      const paidData = (await paidResponse.json()) as AgentResponse;

      // Check for settlement info in response headers (x402 protocol)
      const paymentReceiptHeader = paidResponse.headers.get("x-payment-response")
        || paidResponse.headers.get("payment-response");
      let headerReceipt: { transaction?: string; network?: string; success?: boolean } | null = null;

      if (paymentReceiptHeader) {
        try {
          const decoded = Buffer.from(paymentReceiptHeader, "base64").toString("utf-8");
          headerReceipt = JSON.parse(decoded);
        } catch {
          // Header wasn't base64 JSON, try plain JSON
          try {
            headerReceipt = JSON.parse(paymentReceiptHeader);
          } catch {
            // Ignore parse errors
          }
        }
      }

      if (paidData.success) {
        spin3.stop(true, "Analysis received!");

        // Show payment confirmation - payment was successful if we got a 200 response
        console.log(
          `\n   ${c("green", "\ud83d\udcb0")} ${c("bold", "Payment Processed")}`
        );
        console.log(
          `   ${c("dim", "\u251c\u2500")} Network: ${c("cyan", "Base Mainnet")}`
        );
        console.log(
          `   ${c("dim", "\u251c\u2500")} Amount:  ${c("green", formatUSDC(amount))}`
        );
        console.log(
          `   ${c("dim", "\u251c\u2500")} From:    ${c("blue", this.wallet!.address)}`
        );
        console.log(
          `   ${c("dim", "\u251c\u2500")} To:      ${c("blue", requirement.payTo)}`
        );

        // Try to get transaction hash from various sources
        const txHash = paidData.settlement?.transaction
          || headerReceipt?.transaction
          || paidResponse.headers.get("x-transaction-hash");

        if (txHash) {
          console.log(
            `   ${c("dim", "\u251c\u2500")} Tx Hash: ${c("cyan", txHash)}`
          );
          const explorerUrl = `https://basescan.org/tx/${txHash}`;
          console.log(`   ${c("dim", "\u2514\u2500")} Explorer:`);
          console.log(`      ${c("blue", explorerUrl)}`);
        } else {
          console.log(
            `   ${c("dim", "\u2514\u2500")} Status:  ${c("yellow", "Settlement pending (async)")}`
          );
        }

        // Step 5: Display response
        printStep(5, "Agent Response", "Analysis complete");
        this.displayAgentResponse(agent, paidData);

        return { response: paidData, amount, txHash: txHash || null };
      } else {
        spin3.stop(false, "Request failed");
        console.log(c("red", `   Error: ${paidData.error || "Unknown error"}`));
        return null;
      }
    } else if (initialResponse.ok) {
      // Got response without payment (cached or free)
      spin1.stop(true, `HTTP ${c("green", "200")} (response received)`);
      const data = (await initialResponse.json()) as AgentResponse;
      if (data.success) {
        printStep(2, "Agent Response", "Displaying data");
        this.displayAgentResponse(agent, data);
        return { response: data, amount: "0", txHash: null };
      }
    } else {
      spin1.stop(false, `HTTP ${initialResponse.status}`);
      const data = (await initialResponse.json()) as AgentResponse;
      console.log(c("red", `   Error: ${data.error || "Unknown error"}`));
    }

    return null;
  }

  /**
   * Display formatted agent response based on response type.
   * Each agent type has specialized formatting.
   *
   * @param agent - Agent ID for header
   * @param response - Agent response to display
   */
  displayAgentResponse(agent: AgentId, response: AgentResponse): void {
    if (!response.success || !response.data) {
      console.log(c("red", "   No data available"));
      return;
    }

    const data = response.data;
    const lines: string[] = [];

    if ("status" in data && "severity" in data) {
      // Flare/Crisis style response - alert-based
      const status = data.status as string;
      const severity = data.severity as string;
      const assessment = data.assessment as string;

      const statusIcon =
        status === "alert"
          ? c("red", "\ud83d\udea8 ALERT")
          : c("green", "\u2713 CLEAR");
      const severityColors: Record<string, string> = {
        none: c("green", "NONE"),
        low: c("yellow", "LOW"),
        medium: c("yellow", "MEDIUM"),
        high: c("red", "HIGH"),
        critical: c("red", "CRITICAL"),
      };

      lines.push(`${c("bold", "Status:")}   ${statusIcon}`);
      lines.push(
        `${c("bold", "Severity:")} ${severityColors[severity] || severity}`
      );
      lines.push(`${c("bold", "Time:")}     ${data.checked_at || "N/A"}`);
      lines.push("");
      lines.push(c("bold", "Assessment:"));

      // Word-wrap assessment text
      const words = assessment.split(" ");
      let line = "  ";
      for (const word of words) {
        if (line.length + word.length > 64) {
          lines.push(line);
          line = "  " + word + " ";
        } else {
          line += word + " ";
        }
      }
      if (line.trim()) lines.push(line);

      // Display signals if present - show full details
      const signals = data.signals as
        | Array<{ type: string; source: string; detail: string; [key: string]: unknown }>
        | undefined;
      if (signals && signals.length > 0) {
        lines.push("");
        lines.push(c("bold", "Signals:"));
        signals.forEach((sig, i) => {
          lines.push("");
          lines.push(`  ${c("cyan", `[${i + 1}]`)} ${c("bold", sig.type)}`);
          lines.push(`      ${c("dim", "Source:")} ${sig.source}`);
          if (sig.detail) {
            // Word-wrap the detail text
            const detailWords = sig.detail.split(" ");
            let detailLine = "      " + c("dim", "Detail:") + " ";
            for (const word of detailWords) {
              if (detailLine.length + word.length > 70) {
                lines.push(detailLine);
                detailLine = "              " + word + " ";
              } else {
                detailLine += word + " ";
              }
            }
            if (detailLine.trim()) lines.push(detailLine);
          }
          // Show any additional fields in the signal
          Object.entries(sig).forEach(([key, value]) => {
            if (!["type", "source", "detail"].includes(key) && value) {
              lines.push(`      ${c("dim", key + ":")} ${String(value)}`);
            }
          });
        });
      }

      if (typeof data.datapointsAnalysed === "number") {
        lines.push("");
        lines.push(`${c("dim", "Datapoints Analysed:")} ${data.datapointsAnalysed.toLocaleString()}`);
      }
    } else if ("environment" in data && "key_factors" in data) {
      // Core/World Pulse style response - state synthesis
      const env = data.environment as string;
      const assessment = data.assessment as string;
      const keyFactors = data.key_factors as string[];

      const envColors: Record<string, string> = {
        stable: c("green", "STABLE"),
        elevated: c("yellow", "ELEVATED"),
        stressed: c("red", "STRESSED"),
        crisis: c("red", "CRISIS"),
      };

      lines.push(`${c("bold", "Environment:")} ${envColors[env] || env}`);
      lines.push(`${c("bold", "Time:")}        ${data.timestamp || "N/A"}`);
      lines.push("");
      lines.push(c("bold", "Assessment:"));

      // Word-wrap assessment text
      const words = assessment.split(" ");
      let line = "  ";
      for (const word of words) {
        if (line.length + word.length > 64) {
          lines.push(line);
          line = "  " + word + " ";
        } else {
          line += word + " ";
        }
      }
      if (line.trim()) lines.push(line);

      // Display key factors - show full text with word wrapping
      if (keyFactors && keyFactors.length > 0) {
        lines.push("");
        lines.push(c("bold", "Key Factors:"));
        keyFactors.forEach((factor, i) => {
          lines.push("");
          // Word-wrap each factor
          const factorWords = factor.split(" ");
          let factorLine = `  ${c("cyan", `[${i + 1}]`)} `;
          for (const word of factorWords) {
            if (factorLine.length + word.length > 66) {
              lines.push(factorLine);
              factorLine = "      " + word + " ";
            } else {
              factorLine += word + " ";
            }
          }
          if (factorLine.trim()) lines.push(factorLine);
        });
      }

      if (typeof data.datapointsAnalysed === "number") {
        lines.push("");
        lines.push(`${c("dim", "Datapoints Analysed:")} ${data.datapointsAnalysed.toLocaleString()}`);
      }
    } else if ("trends" in data) {
      // Horizon style response - trend detection
      const env = data.environment as string;
      const trends = data.trends as Array<{
        name: string;
        direction: string;
        confidence: string;
        description?: string;
        [key: string]: unknown;
      }>;

      lines.push(`${c("bold", "Environment:")} ${env}`);
      lines.push(
        `${c("bold", "Window:")}      ${data.analysis_window || "7 days"}`
      );

      if (trends && trends.length > 0) {
        lines.push("");
        lines.push(c("bold", "Emerging Trends:"));
        trends.forEach((trend, i) => {
          const arrow =
            trend.direction === "up"
              ? c("green", "\u2191 UP")
              : trend.direction === "down"
              ? c("red", "\u2193 DOWN")
              : c("dim", "\u2192 STABLE");
          lines.push("");
          lines.push(`  ${c("cyan", `[${i + 1}]`)} ${c("bold", trend.name)}`);
          lines.push(`      ${c("dim", "Direction:")}  ${arrow}`);
          lines.push(`      ${c("dim", "Confidence:")} ${trend.confidence}`);
          // Show description if present
          if (trend.description) {
            const descWords = trend.description.split(" ");
            let descLine = "      " + c("dim", "Details:") + "    ";
            for (const word of descWords) {
              if (descLine.length + word.length > 68) {
                lines.push(descLine);
                descLine = "                  " + word + " ";
              } else {
                descLine += word + " ";
              }
            }
            if (descLine.trim()) lines.push(descLine);
          }
          // Show any additional fields
          Object.entries(trend).forEach(([key, value]) => {
            if (!["name", "direction", "confidence", "description"].includes(key) && value) {
              lines.push(`      ${c("dim", key + ":")} ${String(value)}`);
            }
          });
        });
      }
    } else if ("policy_signals" in data) {
      // Trade & Economic style response
      const env = data.environment as string;
      const signals = data.policy_signals as Array<{
        type: string;
        impact: string;
        description?: string;
        [key: string]: unknown;
      }>;

      lines.push(`${c("bold", "Environment:")} ${env}`);

      if (signals && signals.length > 0) {
        lines.push("");
        lines.push(c("bold", "Policy Signals:"));
        signals.forEach((sig, i) => {
          lines.push("");
          lines.push(`  ${c("cyan", `[${i + 1}]`)} ${c("bold", sig.type)}`);
          const impactColor = sig.impact === "high" ? "red" : sig.impact === "medium" ? "yellow" : "green";
          lines.push(`      ${c("dim", "Impact:")} ${c(impactColor, sig.impact.toUpperCase())}`);
          // Show description if present
          if (sig.description) {
            const descWords = sig.description.split(" ");
            let descLine = "      " + c("dim", "Details:") + " ";
            for (const word of descWords) {
              if (descLine.length + word.length > 68) {
                lines.push(descLine);
                descLine = "               " + word + " ";
              } else {
                descLine += word + " ";
              }
            }
            if (descLine.trim()) lines.push(descLine);
          }
          // Show any additional fields
          Object.entries(sig).forEach(([key, value]) => {
            if (!["type", "impact", "description"].includes(key) && value) {
              lines.push(`      ${c("dim", key + ":")} ${String(value)}`);
            }
          });
        });
      }

      // Show full summary with word wrapping
      if (data.summary) {
        lines.push("");
        lines.push(c("bold", "Summary:"));
        const summaryWords = (data.summary as string).split(" ");
        let summaryLine = "  ";
        for (const word of summaryWords) {
          if (summaryLine.length + word.length > 66) {
            lines.push(summaryLine);
            summaryLine = "  " + word + " ";
          } else {
            summaryLine += word + " ";
          }
        }
        if (summaryLine.trim()) lines.push(summaryLine);
      }

      // Show commodity snapshot if present
      if (data.commodity_snapshot) {
        lines.push("");
        lines.push(c("bold", "Commodity Snapshot:"));
        const snapshot = data.commodity_snapshot as Record<string, unknown>;
        Object.entries(snapshot).forEach(([key, value]) => {
          lines.push(`  ${c("dim", key + ":")} ${String(value)}`);
        });
      }

      // Show macro context if present
      if (data.macro_context) {
        lines.push("");
        lines.push(c("bold", "Macro Context:"));
        const macro = data.macro_context as Record<string, unknown>;
        Object.entries(macro).forEach(([key, value]) => {
          lines.push(`  ${c("dim", key + ":")} ${String(value)}`);
        });
      }
    } else {
      // Generic JSON display for unknown response formats
      lines.push(c("bold", "Raw Response:"));
      const json = JSON.stringify(data, null, 2).split("\n");
      json.slice(0, 15).forEach((line) => lines.push("  " + line));
      if (json.length > 15) lines.push("  ...");
    }

    console.log("\n" + drawBox(`${AGENTS[agent].name} Analysis`, lines));
  }
}

// =============================================================================
// JSON Export
// =============================================================================

/**
 * Prompt user for filename and save analysis to JSON file.
 *
 * @param agent - Agent ID that was queried
 * @param result - Query result with response and amount
 * @param rl - Readline interface for user input
 */
async function saveAnalysisToJson(
  agent: AgentId,
  result: { response: AgentResponse; amount: string; txHash: string | null },
  rl: readline.Interface
): Promise<void> {
  const question = (prompt: string): Promise<string> => {
    return new Promise((resolve) => rl.question(prompt, resolve));
  };

  // Generate default filename with timestamp
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const defaultFilename = `blackswan-${agent}-${timestamp}.json`;

  console.log("");
  const filename = await question(
    c("cyan", "\u2192 ") +
      `Enter filename (default: ${c("dim", defaultFilename)}): `
  );
  const finalFilename = filename.trim() || defaultFilename;

  // Ensure .json extension
  const jsonFilename = finalFilename.endsWith(".json")
    ? finalFilename
    : `${finalFilename}.json`;

  // Get transaction hash from result or response settlement
  const txHash = result.txHash || result.response.settlement?.transaction || null;

  // Build export structure
  const exported: ExportedAnalysis = {
    agent,
    agentName: AGENTS[agent].name,
    timestamp: new Date().toISOString(),
    settlement: {
      transaction: txHash,
      network: result.response.settlement?.network || "base",
      explorer: txHash ? `https://basescan.org/tx/${txHash}` : null,
      amount: formatUSDC(result.amount),
    },
    analysis: result.response.data || {},
  };

  try {
    const filePath = join(process.cwd(), jsonFilename);
    writeFileSync(filePath, JSON.stringify(exported, null, 2));
    console.log(`${c("green", "\u2713")} Saved to ${c("cyan", filePath)}`);
  } catch (error) {
    console.log(
      `${c("red", "\u2717")} Failed to save: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

// =============================================================================
// Interactive CLI
// =============================================================================

/**
 * Run the interactive CLI menu loop.
 * Displays agent selection, processes queries, offers export, and loops.
 *
 * @param client - BlackSwan client instance
 */
async function runInteractive(client: BlackSwanClient): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt: string): Promise<string> => {
    return new Promise((resolve) => rl.question(prompt, resolve));
  };

  const agentList = Object.entries(AGENTS);

  // Main menu loop
  while (true) {
    console.log("\n" + c("bold", "Select an agent to query:"));
    console.log("");

    // Display agent options
    agentList.forEach(([id, info], i) => {
      console.log(
        `  ${c("cyan", `[${i + 1}]`)} ${info.name.padEnd(16)} ${c(
          "dim",
          info.desc.padEnd(20)
        )} ${c("yellow", info.price)}`
      );
    });

    console.log("");
    console.log(`  ${c("cyan", "[h]")} Health check`);
    console.log(`  ${c("cyan", "[q]")} Quit`);
    console.log("");

    const choice = await question(c("cyan", "\u2192 ") + "Enter choice: ");
    const trimmed = choice.trim().toLowerCase();

    // Handle quit
    if (trimmed === "q" || trimmed === "quit" || trimmed === "exit") {
      console.log(`\n${c("cyan", "\ud83d\udc4b")} Goodbye!\n`);
      rl.close();
      return;
    }

    // Handle health check
    if (trimmed === "h" || trimmed === "health") {
      const health = await client.checkHealth();
      if (health) {
        const lines = [
          `${c("dim", "Service:")}     ${health.service}`,
          `${c("dim", "Version:")}     ${health.version}`,
          `${c("dim", "x402:")}        v${health.x402Version}`,
          `${c("dim", "Network:")}     ${health.payment.network}`,
          `${c("dim", "Facilitator:")} ${health.payment.facilitator}`,
          "",
          c("bold", "Agents:"),
        ];
        Object.entries(health.agents).forEach(([id, info]) => {
          lines.push(`  ${info.name.padEnd(28)} ${c("yellow", info.price)}`);
        });
        console.log("\n" + drawBox("Server Health", lines));
      }
      continue;
    }

    // Handle agent selection
    const num = parseInt(trimmed, 10);
    if (num >= 1 && num <= agentList.length) {
      const [agentId] = agentList[num - 1];
      const result = await client.queryAgent(agentId as AgentId);

      // Offer to save analysis if successful
      if (result && result.response.success) {
        console.log("");
        const saveChoice = await question(
          c("cyan", "\u2192 ") + "Save analysis to JSON? (y/n): "
        );

        if (
          saveChoice.trim().toLowerCase() === "y" ||
          saveChoice.trim().toLowerCase() === "yes"
        ) {
          await saveAnalysisToJson(agentId as AgentId, result, rl);
        }
      }
    } else {
      console.log(c("red", "   Invalid choice. Enter 1-6, h, or q."));
    }
  }
}

// =============================================================================
// Main Entry Point
// =============================================================================

/**
 * Main function - CLI entry point.
 * Initializes client, validates wallet, runs health check, starts interactive mode.
 */
async function main(): Promise<void> {
  // Print welcome banner
  printHeader();

  // Validate wallet configuration
  if (!RAW_WALLET_PRIVATE_KEY) {
    console.log(c("red", "\u2717") + " Missing wallet configuration!\n");
    console.log(
      "  To use this client, you need to set your wallet private key:"
    );
    console.log("");
    console.log(
      `  1. Copy ${c("cyan", ".env.example")} to ${c("cyan", ".env")}`
    );
    console.log(
      `  2. Add your private key: ${c(
        "dim",
        "WALLET_PRIVATE_KEY=your_key_here"
      )}`
    );
    console.log("");
    console.log(
      "  Your wallet must have USDC on Base Mainnet to pay for queries."
    );
    console.log(`  Get USDC on Base: ${c("blue", "https://app.uniswap.org")}`);
    console.log("");
    console.log(
      c("dim", "  Note: Private key can be with or without 0x prefix")
    );
    console.log("");
    process.exit(1);
  }

  // Normalize and validate private key (handles both 0x and non-0x formats)
  const normalizedPrivateKey = normalizePrivateKey(RAW_WALLET_PRIVATE_KEY);
  const validation = validatePrivateKey(normalizedPrivateKey);

  if (!validation.valid) {
    console.log(c("red", "\u2717") + " Invalid private key format!\n");
    console.log(`  ${c("red", "Error:")} ${validation.error}`);
    console.log("");
    console.log("  Private key format:");
    console.log(
      `    ${c("green", "\u2713")} With 0x prefix:    ${c(
        "dim",
        "0x1234567890abcdef... (66 characters total)"
      )}`
    );
    console.log(
      `    ${c("green", "\u2713")} Without 0x prefix: ${c(
        "dim",
        "1234567890abcdef... (64 characters total)"
      )}`
    );
    console.log("");
    process.exit(1);
  }

  // Initialize client with normalized private key
  const client = new BlackSwanClient(normalizedPrivateKey);

  // Show connection info
  console.log(
    drawBox("Connection Info", [
      `${c("dim", "Server:")}  ${c("blue", SERVER_URL)}`,
      `${c("dim", "Network:")} ${c("cyan", "Base Mainnet (USDC)")}`,
      `${c("dim", "Wallet:")}  ${
        client.getWalletAddress()
          ? c("green", client.getWalletAddress()!)
          : c("red", "Not configured")
      }`,
    ])
  );

  // Health check
  const health = await client.checkHealth();
  if (!health) {
    console.log(c("red", "\nFailed to connect to BlackSwan x402 gateway."));
    console.log(
      c("dim", "Please check your internet connection and try again.\n")
    );
    process.exit(1);
  }

  // Start interactive mode
  await runInteractive(client);
}

// Run main and handle errors
main().catch((error) => {
  console.error(c("red", "Fatal error:"), error);
  process.exit(1);
});
