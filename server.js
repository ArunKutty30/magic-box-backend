const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const helmet = require("helmet");
require("dotenv").config();

const connectDB = require("./config/database");
const { initializeSolanaConnection } = require("./config/solana");

// Connect to MongoDB
connectDB();

// Initialize Solana connection
if (process.env.SOLANA_RPC_URL) {
  try {
    initializeSolanaConnection(process.env.SOLANA_RPC_URL);
    console.log("Solana connection initialized");
  } catch (error) {
    console.error("Error initializing Solana connection:", error.message);
  }
}

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to Magic Box Backend API",
    version: "1.0.0",
    endpoints: {
      transactions: "/api/transactions",
      rewards: "/api/rewards",
      referrals: "/api/referrals",
      cycles: "/api/cycles",
    },
  });
});

// API Routes
app.use("/api/transactions", require("./routes/transactionRoutes"));
app.use("/api/rewards", require("./routes/rewardRoutes"));
app.use("/api/referrals", require("./routes/referralRoutes"));
app.use("/api/cycles", require("./routes/cycleRoutes"));

// Error handling middleware
const errorHandler = require("./middleware/errorHandler");
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
