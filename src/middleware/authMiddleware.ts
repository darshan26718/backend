import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User, IUserDocument } from "../models/User";

export interface AuthRequest extends Request {
  user?: IUserDocument;
}

export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ success: false, message: "Missing or invalid authorization header" });
      return;
    }

    const token = header.split(" ")[1];
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      res.status(500).json({ success: false, message: "Server authentication is not configured" });
      return;
    }

    const decoded = jwt.verify(token, secret) as { userId: string };
    const user = await User.findById(decoded.userId);
    if (!user) {
      res.status(401).json({ success: false, message: "User account no longer exists" });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ success: false, message: "Token has expired" });
      return;
    }
    res.status(401).json({ success: false, message: "Invalid token" });
  }
}
