import { DataSource } from "typeorm";
import WalletModel from "../models/wallet";
import BlockModel from "../models/block";
import Authenticate from "../models/authenticate";

/**
 * Singleton class to manage the database connection.
 */
export default class Database {
  private static instance?: DataSource;

  /**
   * This method returns the singleton instance of the DataSource.
   * If the instance does not exist, it creates a new one and initializes it.
   */
  public static async getInstance() {
    if (Database.instance) return Database.instance;

    Database.instance = new DataSource({
      type: "sqlite",
      database: "database.sqlite3",
      synchronize: true,
      entities: [WalletModel, BlockModel, Authenticate]
    });
    await Database.instance.initialize();
    return Database.instance;
  }
}
