```
██████╗ ██╗      █████╗  ██████╗██╗  ██╗███████╗██╗    ██╗ █████╗ ███╗   ██╗
██╔══██╗██║     ██╔══██╗██╔════╝██║ ██╔╝██╔════╝██║    ██║██╔══██╗████╗  ██║
██████╔╝██║     ███████║██║     █████╔╝ ███████╗██║ █╗ ██║███████║██╔██╗ ██║
██╔══██╗██║     ██╔══██║██║     ██╔═██╗ ╚════██║██║███╗██║██╔══██║██║╚██╗██║
██████╔╝███████╗██║  ██║╚██████╗██║  ██╗███████║╚███╔███╔╝██║  ██║██║ ╚████║
╚═════╝ ╚══════╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝╚══════╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═══╝
                        x402 Starter Client
```

<div align="center">

**Access BlackSwan's risk intelligence agents via x402 payments on Base**

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Network](https://img.shields.io/badge/Network-Base%20Mainnet-blue.svg)](https://base.org/)
[![Payment](https://img.shields.io/badge/Payment-USDC-purple.svg)](https://www.circle.com/en/usdc)
[![Protocol](https://img.shields.io/badge/Protocol-x402-orange.svg)](https://x402.org/)

</div>

---

## ⚡ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure your wallet
cp .env.example .env
# Edit .env → add your private key

# 3. Run the client
npm run dev
```

---

## 🎯 What Is This?

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│   This CLI client lets you query BlackSwan's AI-powered risk intelligence   │
│   agents using micropayments on Base. Pay per query with USDC.              │
│                                                                             │
│   ┌─────────┐      ┌─────────┐      ┌─────────┐      ┌──────────┐           │
│   │ Request │ ───► │   402   │ ───► │  Sign   │ ───► │ Receive  │           │
│   │  Agent  │      │ Payment │      │ Payment │      │ Analysis │           │
│   └─────────┘      └─────────┘      └─────────┘      └──────────┘           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🤖 Available Agents

```
┌──────────────────┬─────────┬─────────────────────────────────────────────────┐
│ Agent            │ Price   │ Description                                     │
├──────────────────┼─────────┼─────────────────────────────────────────────────┤
│ 🔥 Flare         │ $0.01   │ Precursor Detection - Early warning signals     │
│ 🧠 Core          │ $0.03   │ State Synthesis - Comprehensive market state    │
│ 🚨 Crisis        │ $0.01   │ Crisis Intelligence - Real-time crisis alerts   │
│ 🌍 World Pulse   │ $0.03   │ World Events - Global event monitoring          │
│ 📈 Horizon       │ $0.01   │ Trend Detection - 7-day emerging patterns       │
│ 📊 Trade & Econ  │ $0.01   │ Policy Monitor - Tariffs & sanctions tracking   │
└──────────────────┴─────────┴─────────────────────────────────────────────────┘
```

---

## 📋 Prerequisites

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│  ✓ Node.js 18+             Required for ES modules                          │
│  ✓ USDC on Base            To pay for agent queries                         │
│  ✓ Wallet Private Key      For signing payments (stays local)               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Getting USDC on Base

| Method               | Link                                                        |
| -------------------- | ----------------------------------------------------------- |
| Bridge from Ethereum | [bridge.base.org](https://bridge.base.org)                  |
| Swap on Uniswap      | [app.uniswap.org](https://app.uniswap.org) (select Base)    |
| Buy on Coinbase      | [coinbase.com](https://www.coinbase.com) → withdraw to Base |

---

## 🔧 Environment Setup

Create a `.env` file in the project root:

```bash
# .env
WALLET_PRIVATE_KEY=your_private_key_here
```

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  ⚠️  SECURITY NOTE                                                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  • Never commit your .env file to version control                           │
│  • Your private key is ONLY used locally for signing                        │
│  • The key is NEVER transmitted to any server                               │
│  • Only the payment signature is sent with requests                         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🖥️ Usage

### Running the Client

```bash
npm start          # Run compiled client
npm run dev        # Build and run
npm run build      # Just compile TypeScript
```

### Interactive Menu

```
┌─────────────────── Connection Info ────────────────────┐
│ Server:  https://x402.blackswan.wtf                    │
│ Network: Base Mainnet (USDC)                           │
│ Wallet:  0x1234...abcd                                 │
└────────────────────────────────────────────────────────┘

Select an agent to query:

  [1] Flare            Precursor Detection      $0.01
  [2] Core             State Synthesis          $0.03
  [3] Crisis           Crisis Intelligence      $0.01
  [4] World Pulse      World Events             $0.03
  [5] Horizon          Trend Detection          $0.01
  [6] Trade & Economic Policy Monitor           $0.01

  [h] Health check
  [q] Quit

→ Enter choice: _
```

### Payment Flow Visualization

```
 STEP 1  Initial Request - Sending request without payment
──────────────────────────────────────────────────────────────────────
✓ Sending request... HTTP 402 Payment Required

 STEP 2  Payment Required - Review payment details

   ⚡ Payment Details
   ├─ Network:  eip155:8453
   ├─ Amount:   $0.01 USDC
   ├─ Pay To:   0xABCD...1234
   ├─ Timeout:  600s
   └─ x402 Ver: 2

 STEP 3  Sign Payment - Creating EIP-712 signature
──────────────────────────────────────────────────────────────────────
✓ Signing payment authorization... Signature created

   🔐 EIP-712 Signature
   ├─ From:   0x1234...abcd
   ├─ To:     0xABCD...1234
   └─ Value:  $0.01 USDC

 STEP 4  Submit Payment - Sending request with payment signature
──────────────────────────────────────────────────────────────────────
✓ Processing payment and fetching analysis... Analysis received!

   💰 Settlement Confirmed
   ├─ Tx:      0x7890ab...cdef1234
   ├─ Network: base
   └─ Explorer: https://basescan.org/tx/0x7890ab...

 STEP 5  Agent Response - Analysis complete
──────────────────────────────────────────────────────────────────────

┌─────────────────────── Flare Analysis ───────────────────────────┐
│ Status:   ✓ CLEAR                                                │
│ Severity: NONE                                                   │
│ Time:     2024-01-15T10:30:45Z                                   │
│                                                                  │
│ Assessment:                                                      │
│   No significant precursor signals detected. Market conditions   │
│   remain stable with normal volatility patterns.                 │
└──────────────────────────────────────────────────────────────────┘

→ Save analysis to JSON? (y/n): _
```

---

## 💾 JSON Export

Save any analysis to a JSON file for later use:

```
→ Save analysis to JSON? (y/n): y
→ Enter filename (default: blackswan-flare-2024-01-15T10-30-45.json):
✓ Saved to /Users/you/blackswan-flare-2024-01-15T10-30-45.json
```

### Export Format

```json
{
  "agent": "flare",
  "agentName": "Flare",
  "timestamp": "2024-01-15T10:30:45.123Z",
  "settlement": {
    "transaction": "0x7890abcdef...",
    "network": "base",
    "explorer": "https://basescan.org/tx/0x7890abcdef...",
    "amount": "$0.01 USDC"
  },
  "analysis": {
    "status": "clear",
    "severity": "none",
    "assessment": "No significant precursor signals detected..."
  }
}
```

---

## 📁 Project Structure

```
blackswan-x402-starter/
│
├── 📄 package.json        Dependencies & scripts
├── 📄 tsconfig.json       TypeScript config
├── 📄 .env.example        Environment template
├── 📄 .gitignore          Git ignore rules
├── 📄 README.md           This file
│
├── 📂 src/
│   └── 📄 index.ts        Main CLI application
│
└── 📂 dist/               Compiled output (after build)
    ├── 📄 index.js
    ├── 📄 index.d.ts
    └── 📄 index.js.map
```

---

## 🔄 How x402 Payments Work

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           x402 Payment Protocol                             │
└─────────────────────────────────────────────────────────────────────────────┘

     ┌──────────┐                                        ┌──────────┐
     │  Client  │                                        │  Server  │
     └────┬─────┘                                        └────┬─────┘
          │                                                   │
          │  1. POST /smart-agents/flare                      │
          │ ─────────────────────────────────────────────────►│
          │                                                   │
          │  2. HTTP 402 Payment Required                     │
          │    + Payment requirements (amount, address, etc)  │
          │◄───────────────────────────────────────────────── │
          │                                                   │
     ┌────┴─────┐                                             │
     │  Sign    │  3. Create EIP-712 signature                │
     │  Locally │     (private key never leaves device)       │
     └────┬─────┘                                             │
          │                                                   │
          │  4. POST /smart-agents/flare                      │
          │    + PAYMENT-SIGNATURE header                     │
          │ ─────────────────────────────────────────────────►│
          │                                            ┌──────┴──────┐
          │                                            │   Verify    │
          │                                            │   & Settle  │
          │                                            │   on-chain  │
          │                                            └──────┬──────┘
          │  5. HTTP 200 OK                                   │
          │    + Agent analysis                               │
          │    + Settlement receipt                           │
          │◄───────────────────────────────────────────────── │
          │                                                   │
     ┌────┴─────┐                                             │
     │ Display  │                                             │
     │ Analysis │                                             │
     └──────────┘                                             │
```

---

## 🔧 Troubleshooting

<details>
<summary><b>❌ "Missing wallet configuration"</b></summary>

```bash
# Create .env file
cp .env.example .env

# Edit and add your private key
nano .env
# or
code .env
```

</details>

<details>
<summary><b>❌ "Failed to connect to BlackSwan x402 gateway"</b></summary>

- Check your internet connection
- Gateway URL: `https://x402.blackswan.wtf`
- Try the health check: select `[h]` from menu

</details>

<details>
<summary><b>❌ "Signing failed" or Payment Errors</b></summary>

- Verify your wallet has USDC on **Base Mainnet** (not Ethereum!)
- Check private key format: 64 hex characters (with or without `0x` prefix)
- Ensure you have enough USDC for the agent price

</details>

<details>
<summary><b>❌ Transaction Not Settling</b></summary>

- Base transactions usually settle in seconds
- Check the BaseScan link shown in output
- The x402 facilitator handles settlement automatically

</details>

---

## 🔒 Security

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           Security Model                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  🔐 Private Keys     Your key NEVER leaves your machine                     │
│                      Only the signature is transmitted                      │
│                                                                             │
│  🔒 HTTPS            All gateway communication is encrypted                 │
│                                                                             │
│  ✍️  EIP-712          Signatures are amount & recipient specific            │
│                      Cannot be reused or modified                           │
│                                                                             │
│  ⏱️  Time-Limited     Authorizations expire after ~10 minutes               │
│                      Invalid signatures cannot be used                      │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 📚 Learn More

| Resource          | Link                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| x402 Protocol     | [x402.org](https://x402.org)                                             |
| BlackSwan         | [blackswan.wtf](https://blackswan.wtf)                                   |
| Base Network      | [base.org](https://base.org)                                             |
| EIP-712 Spec      | [eips.ethereum.org/EIPS/eip-712](https://eips.ethereum.org/EIPS/eip-712) |
| BaseScan Explorer | [basescan.org](https://basescan.org)                                     |

---

<div align="center">

```
╔═══════════════════════════════════════════════════════════════════╗
║                                                                   ║
║   Built with ♥ by BlackSwan │ Powered by x402 │ MIT License       ║
║                                                                   ║
╚═══════════════════════════════════════════════════════════════════╝
```

</div>
