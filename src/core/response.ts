import { Response } from "express";

/**
 * This function is used to send a standardized JSON response.
 */
export default function sendResponse(response: Response, statusCode: number, data?: any, error?: string | Error) {
  // Check if the response has already been sent
  if (response.headersSent) {
    console.warn("Response has already been sent, cannot send again.");
    return;
  }

  return response.status(statusCode).json({
    data: data || null,
    error: error ? (typeof error === "string" ? error : error.message) : null
  });
}
