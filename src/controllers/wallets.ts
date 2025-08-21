import { Router, Request, Response } from "express";
import WalletModel from "../models/wallet";
import sendResponse from "../core/response";
import { createPublicKey, KeyObject } from "crypto";
import Database from "../core/database";
import uploadPrivateKeyMiddleware from "../middlewares/privateKey";
import Authenticate from "../models/authenticate";

/**
 * This function handles the creation of a new wallet with an initial balance.
 */
async function createWallet(request: Request, response: Response) {
  try {
    // Check if body exist
    if (!request.body || typeof request.body !== "object") {
      return sendResponse(response, 400, undefined, "Invalid request body. Expected an object.");
    }

    // Check if the initial balance is provided
    const initialBalance: number | undefined = request.body.initialBalance;
    if (!initialBalance || typeof initialBalance !== "number" || initialBalance < 0) {
      return sendResponse(response, 400, undefined, "Invalid initial balance. It must be a non-negative number.");
    }

    // Create a new wallet with the initial balance
    const { privateKey, wallet } = await WalletModel.createWallet(initialBalance);

    // Add the private key to the wallet object
    const responseData = {
      address: wallet.address,
      publicKey: wallet.publicKey,
      privateKey: {
        content: Buffer.from(privateKey).toString("base64"),
        format: "base64",
        fileName: "privateKey.pem",
        mimeType: "application/x-pem-file"
      },
      initialBalance: wallet.initialBalance,
      balance: wallet.balance
    };
    return sendResponse(response, 201, responseData);
  } catch (error) {
    console.error("Error creating wallet:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while creating wallet.");
  }
}

/**
 * This function handles the authentication of a wallet using a private key.
 */
async function authenticateWallet(request: Request, response: Response) {
  try {
    // Check if the private key file is provided
    const files = request.files as { [fieldname: string]: Express.Multer.File[] };

    if (!files || !files.privateKey || files.privateKey.length === 0) {
      return sendResponse(response, 400, undefined, "Private key file is required.");
    }

    if (files.privateKey.length > 1) {
      return sendResponse(response, 400, undefined, "Only one private key file is allowed.");
    }

    // Get the private key content from the uploaded file
    const privateKeyFile = files.privateKey[0];
    const privateKeyContent = privateKeyFile.buffer.toString("utf8");

    // Extract the public key from the private key
    let publicKeyObject: KeyObject;
    let publicKeyPem: string;

    try {
      publicKeyObject = createPublicKey(privateKeyContent);
      publicKeyPem = publicKeyObject.export({
        type: "spki",
        format: "pem"
      }) as string;
    } catch {
      return sendResponse(response, 400, undefined, "Invalid private key. Cannot extract public key.");
    }

    // Search for wallet in database using multiple potential addresses
    const database = await Database.getInstance();

    // Try to find wallet by public key first
    const wallet = await database.manager.findOne(WalletModel, {
      where: { publicKey: publicKeyPem }
    });

    if (!wallet) {
      return sendResponse(response, 404, undefined, "Wallet not found. This private key does not correspond to any existing wallet.");
    }

    // Find the token
    let authenticate = await database.manager.findOne(Authenticate, { where: { wallet: { address: wallet.address } } });
    if (!authenticate) {
      authenticate = new Authenticate();
      authenticate.wallet = wallet;
      await database.manager.save(authenticate);
    }
    return sendResponse(response, 200, authenticate.toJSON());
  } catch (error) {
    console.error("Authentication error:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error during authentication.");
  }
}

/**
 * This function retrieves a wallet by its address.
 */
async function getSpecificWallet(request: Request, response: Response) {
  // Get the address params parameter
  const address = request.params.address as string;

  try {
    const database = await Database.getInstance();
    const wallet = await database.manager.findOne(WalletModel, { where: { address: address } });
    if (!wallet) {
      return sendResponse(response, 404, undefined, "Wallet not found.");
    }
    return sendResponse(response, 200, wallet.toJSON());
  } catch (error) {
    console.error("Error fetching wallet:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while fetching wallet.");
  }
}

async function getAllWallets(request: Request, response: Response) {
  try {
    const database = await Database.getInstance();
    const wallets = await database.manager.find(WalletModel);
    return sendResponse(
      response,
      200,
      wallets.map((wallet) => wallet.toJSON())
    );
  } catch (error) {
    console.error("Error fetching wallets:", error);
    if (error instanceof Error) return sendResponse(response, 400, undefined, error.message);
    return sendResponse(response, 500, undefined, "Internal server error while fetching wallets.");
  }
}

const walletRouter = Router();
walletRouter.post("/", createWallet);
walletRouter.post("/authenticate", uploadPrivateKeyMiddleware, authenticateWallet);
walletRouter.get("/", getAllWallets);
walletRouter.get("/:address", getSpecificWallet);
export default walletRouter;
