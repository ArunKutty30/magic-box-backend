# Magic Box Backend - Solana Reward Distribution System

A Node.js backend application built with Express.js and MongoDB for managing Solana token reward distribution with referral system.

## Features

- **Reward Stages (Slabs)**: 5-tier reward system based on total buy amount
- **Stage Upgrade Rules**: Minimum 5 buy transactions required for stage upgrade
- **Referral System**: 5-level referral rewards (2% + 0.5% x 4 levels)
- **Referral Boost**: +1% extra reward claim for 5 days when user has referrals
- **Transaction Tracking**: Record and track all BUY, SELL, and CLAIM transactions
- **Reward Cycles**: Manage reward distribution cycles
- **Solana Integration**: Wallet validation and transaction verification

## Reward Stages

- **Stage 1**: 500K – 5M → 5%
- **Stage 2**: 5M – 10M → 7%
- **Stage 3**: 10M – 15M → 8%
- **Stage 4**: 15M – 20M → 9%
- **Stage 5**: 20M+ → 10%

### Stage Upgrade Rule
- Stage will only upgrade when user completes minimum 5 BUY transactions
- If `buyCount < 5` → `rewardPercent = 5%` (Stage 1)
- If `buyCount ≥ 5` → stage is calculated normally using total buy amount slabs

## Referral Rewards

- **Level 1**: 2%
- **Level 2**: 0.5%
- **Level 3**: 0.5%
- **Level 4**: 0.5%
- **Level 5**: 0.5%

### Referral Boost
- If user has N referrals, then in the current slot:
- +1% extra reward claim for 5 Days
- Example: Stage reward 7% → boosted reward 8% (for 5 days)

## Project Structure

```
magic-box-backend/
├── config/
│   ├── database.js          # MongoDB connection
│   └── solana.js            # Solana connection & utilities
├── controllers/
│   ├── transactionController.js  # Transaction operations
│   ├── rewardController.js        # Reward calculations & claims
│   ├── referralController.js      # Referral management
│   └── cycleController.js         # Reward cycle management
├── models/
│   ├── User.js              # User model with referral info
│   ├── Transaction.js       # Transaction records
│   ├── UserReward.js        # User reward tracking
│   ├── RewardCycle.js       # Reward cycle management
│   └── Referral.js          # Referral relationships
├── routes/
│   ├── transactionRoutes.js
│   ├── rewardRoutes.js
│   ├── referralRoutes.js
│   └── cycleRoutes.js
├── utils/
│   ├── rewardCalculator.js  # Reward stage calculation logic
│   └── referralHelper.js    # Referral chain & boost logic
├── middleware/
│   └── errorHandler.js      # Error handling middleware
├── server.js                # Main server file
└── package.json
```

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment Variables**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and configure:
   ```
   MONGODB_URI=mongodb://localhost:27017/magic-box
   SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
   PORT=5000
   ```

3. **Start MongoDB**
   Make sure MongoDB is running on your system:
   ```bash
   mongod
   ```

4. **Run the Server**
   ```bash
   # Development mode (with nodemon)
   npm run dev

   # Production mode
   npm start
   ```

5. **Test the API**
   The server will run on `http://localhost:5000`

## API Endpoints

### Transactions
- `POST /api/transactions/buy` - Record a BUY transaction
- `GET /api/transactions/user/:walletAddress` - Get user transactions
- `GET /api/transactions` - Get all transactions

### Rewards
- `GET /api/rewards/user/:walletAddress` - Get user rewards for current cycle
- `POST /api/rewards/claim` - Claim rewards
- `GET /api/rewards` - Get all rewards (admin)
- `GET /api/rewards/stats` - Get reward statistics

### Referrals
- `GET /api/referrals/user/:walletAddress` - Get user referral information
- `GET /api/referrals/leaderboard` - Get referral leaderboard
- `GET /api/referrals/code/:referralCode` - Get user by referral code

### Reward Cycles
- `GET /api/cycles/active` - Get active reward cycle
- `GET /api/cycles` - Get all cycles
- `POST /api/cycles` - Create new cycle (admin)
- `GET /api/cycles/:cycleId/stats` - Get cycle statistics

## Example API Usage

### Record a BUY Transaction
```bash
POST /api/transactions/buy
{
  "walletAddress": "YourSolanaWalletAddress",
  "amount": 1000000,
  "solanaTxHash": "transaction_hash_here",
  "referralCode": "REF123456" // optional
}
```

### Get User Rewards
```bash
GET /api/rewards/user/YourSolanaWalletAddress
```

### Claim Rewards
```bash
POST /api/rewards/claim
{
  "walletAddress": "YourSolanaWalletAddress",
  "amount": 50000,
  "solanaTxHash": "claim_transaction_hash"
}
```

## Dependencies

- **express** - Web framework
- **mongoose** - MongoDB object modeling
- **@solana/web3.js** - Solana blockchain integration
- **dotenv** - Environment variable management
- **cors** - Cross-origin resource sharing
- **morgan** - HTTP request logger
- **helmet** - Security middleware

## Development Dependencies

- **nodemon** - Auto-restart server during development

## Notes

- The contract integration is prepared but not yet implemented (waiting for contract)
- All reward calculations follow the specified rules
- Referral boost activates automatically when user has referrals
- Transaction hashing prevents duplicate transactions
