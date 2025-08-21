import { Router, Request, Response } from "express";
import Database from "../core/database";
import BlockModel from "../models/block";
import sendResponse from "../core/response";
import Authenticate from "../models/authenticate";
import WalletModel from "../models/wallet";
import Validator from "../core/validator";

async function getAllBlocks(request: Request, response: Response) {
  try {
    const database = await Database.getInstance();
    const blocks = await database.manager.find(BlockModel);

    return sendResponse(
      response,
      200,
      blocks.map((block) => block.toJSON())
    );
  } catch (error) {
    console.error("Error fetching blocks:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while fetching blocks.");
  }
}

async function getSpecificBlock(request: Request, response: Response) {
  // Get the block ID from the request parameters
  const blockID = request.params.blockID as string;

  try {
    const database = await Database.getInstance();
    const block = await database.manager.findOne(BlockModel, { where: { blockID } });

    if (!block) {
      return sendResponse(response, 404, undefined, "Block not found.");
    }

    return sendResponse(response, 200, block.toJSON());
  } catch (error) {
    console.error("Error fetching block:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while fetching block.");
  }
}

async function createBlock(request: Request, response: Response) {
  try {
    // Check if token is provided in the headers
    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
      return sendResponse(response, 401, undefined, "Unauthorized: No token provided.");
    }

    // Check if the token is valid
    const database = await Database.getInstance();
    const authenticate = await database.manager.findOne(Authenticate, { where: { token } });
    if (!authenticate) {
      return sendResponse(response, 401, undefined, "Unauthorized: Invalid token.");
    }

    // Get the wallet associated with the token
    const senderWallet = authenticate.wallet;

    // Check if body is empty
    if (!request.body || Object.keys(request.body).length === 0) {
      return sendResponse(response, 400, undefined, "Bad Request: Body is empty.");
    }

    // Check if the require fields are present in the request body
    const { receiveAddress, amount } = request.body;
    if (!receiveAddress || !amount) {
      return sendResponse(response, 400, undefined, "Bad Request: Missing required fields (receiveAddress, amount).");
    }

    // Check if the receiveAddress is a valid wallet address
    const receiverWallet = await database.manager.findOne(WalletModel, { where: { address: receiveAddress } });
    if (!receiverWallet) {
      return sendResponse(response, 404, undefined, "Receiver wallet not found.");
    }

    // Check if the amount is a valid number
    if (typeof amount !== "number") {
      return sendResponse(response, 400, undefined, "Bad Request: Invalid amount.");
    }

    // Create a new transaction
    (await BlockModel.create(senderWallet, receiverWallet, amount)).register();

    return sendResponse(response, 201, { message: "Transaction is created and registering into blockchain." });
  } catch (error) {
    console.error("Error creating block:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while creating block.");
  }
}

async function validateBlock(request: Request, response: Response) {
  // Get the blockID from the params
  const blockID = request.params.blockID as string;

  try {
    const database = await Database.getInstance();
    const block = await database.manager.findOne(BlockModel, { where: { blockID } });

    if (!block) {
      return sendResponse(response, 404, undefined, "Block not found.");
    }

    // Validate the block (e.g., check its structure, hash, etc.)
    const isValid = Validator.validateBlock(block);

    if (!isValid) {
      return sendResponse(response, 400, undefined, "Invalid block.");
    }

    return sendResponse(response, 200, { message: "Block is valid." });
  } catch (error) {
    console.error("Error validating block:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while validating block.");
  }
}

const blockRouter = Router();
blockRouter.get("/", getAllBlocks);
blockRouter.get("/:blockID", getSpecificBlock);
blockRouter.get("/:blockID/validate", validateBlock);
blockRouter.post("/", createBlock);
export default blockRouter;
