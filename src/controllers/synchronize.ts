import { Router, Request, Response } from "express";
import sendResponse from "../core/response";
import Database from "../core/database";
import WalletModel from "../models/wallet";
import BlockModel, { BlockManager } from "../models/block";

async function synchronize(request: Request, response: Response) {
  try {
    const database = await Database.getInstance();

    // Get all information
    const [wallets, blocks] = await Promise.all([database.manager.find(WalletModel), database.manager.find(BlockModel)]);

    // Get pending blocks
    const pendingBlocks = BlockManager.getPendingBlocks();

    return sendResponse(response, 200, {
      wallets: wallets.map((wallet) => wallet.toJSON()),
      blocks: blocks.map((block) => block.toJSON()),
      pendingBlocks: pendingBlocks.map((block) => block.toJSON())
    });
  } catch (error) {
    console.error("Error synchronizing:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while synchronizing.");
  }
}

const synchronizeRouter = Router();
synchronizeRouter.get("/", synchronize);
export default synchronizeRouter;
