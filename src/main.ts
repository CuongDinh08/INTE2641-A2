import { config } from "dotenv";
import Database from "./core/database";
import BlockModel from "./models/block";
import WalletModel from "./models/wallet";
import Validator from "./core/validator";

(async () => {
  // Load environment variables from .env file
  config({ path: ".env", override: true });

  // Connect to the database
  const database = await Database.getInstance();

  // Check if the blockchain is initialized
  const count = await database.manager.count(BlockModel);
  // If the blockchain is not initialized, create the genesis block
  if (count === 0) {
    const genesisData = await WalletModel.createWallet(0.5);
    console.log(`Genesis wallet created with address: ${genesisData.wallet.address}`);
    console.log(`Private key of genesis wallet:\n ${genesisData.privateKey}`);

    await (await BlockModel.create(genesisData.wallet, genesisData.wallet, 0.5)).registerGenesisBlock();

    const wallet1 = await WalletModel.createWallet(100);
    const wallet2 = await WalletModel.createWallet(100);

    (await BlockModel.create(wallet1.wallet, wallet2.wallet, 90)).register();
    (await BlockModel.create(wallet1.wallet, wallet2.wallet, 20)).register();
  }

  await Validator.validateBlockchain();
})();
