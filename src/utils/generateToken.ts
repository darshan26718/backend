import jwt, { SignOptions } from "jsonwebtoken";
import { Types } from "mongoose";

export function generateToken(userId: Types.ObjectId): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");

  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as SignOptions["expiresIn"]
  };
  return jwt.sign({ userId: userId.toString() }, secret, options);
}
