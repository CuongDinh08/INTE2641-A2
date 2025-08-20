import { NextFunction, Request, Response } from "express";
import onFinished from "on-finished";

export default function loggingMiddleware(request: Request, response: Response, next: NextFunction) {
  // Get IP, method, and endpoint
  const ip = request.ip;
  const method = request.method;
  const endpoint = request.originalUrl;

  onFinished(response, (err, res) => {
    const status = res.statusCode;
    console.log(`[${new Date().toISOString()}] ${method} ${endpoint} - ${ip} - ${status}`);
  });

  return next();
}
