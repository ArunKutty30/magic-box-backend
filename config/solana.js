const { Connection, PublicKey } = require('@solana/web3.js');

// Initialize Solana connection
let connection = null;

/**
 * Initialize Solana connection
 * @param {string} rpcUrl - Solana RPC URL
 */
function initializeSolanaConnection(rpcUrl) {
  if (!rpcUrl) {
    throw new Error('Solana RPC URL is required');
  }
  connection = new Connection(rpcUrl, 'confirmed');
  return connection;
}

/**
 * Get Solana connection instance
 * @returns {Connection} Solana connection
 */
function getConnection() {
  if (!connection) {
    const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
    connection = initializeSolanaConnection(rpcUrl);
  }
  return connection;
}

/**
 * Validate Solana wallet address
 * @param {string} address - Wallet address
 * @returns {boolean} Whether address is valid
 */
function isValidWalletAddress(address) {
  try {
    new PublicKey(address);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Verify transaction on Solana
 * @param {string} txHash - Transaction hash
 * @returns {Promise<Object>} Transaction details
 */
async function verifyTransaction(txHash) {
  const conn = getConnection();
  try {
    const tx = await conn.getTransaction(txHash, {
      maxSupportedTransactionVersion: 0,
    });
    return {
      success: true,
      transaction: tx,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = {
  initializeSolanaConnection,
  getConnection,
  isValidWalletAddress,
  verifyTransaction,
};
