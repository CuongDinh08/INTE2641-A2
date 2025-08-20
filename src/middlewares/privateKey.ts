import multer from "multer";

/**
 * This middleware is used to authenticate processing the upload of a private key file.
 */
const uploadPrivateKeyMiddleware = multer().fields([{ name: "privateKey" }]);
export default uploadPrivateKeyMiddleware;
