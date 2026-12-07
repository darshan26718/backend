import { Response } from "express";
import { validationResult } from "express-validator";
import { User } from "../models/User";
import { generateToken } from "../utils/generateToken";
import { AuthRequest } from "../middleware/authMiddleware";

function validationErrors(req: AuthRequest, res: Response): boolean {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({
    success: false,
    message: "Validation failed",
    errors: errors.array().map((error) => ({
      field: "path" in error ? error.path : "field",
      message: error.msg
    }))
  });
  return true;
}

export async function signup(req: AuthRequest, res: Response): Promise<void> {
  if (validationErrors(req, res)) return;
  const { name, email, password } = req.body as {
    name: string;
    email: string;
    password: string;
  };

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    res.status(409).json({ success: false, message: "An account with this email already exists" });
    return;
  }

  const user = await User.create({ name: name.trim(), email: normalizedEmail, password });
  res.status(201).json({
    success: true,
    message: "Account created successfully",
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt
      },
      token: generateToken(user._id)
    }
  });
}

export async function login(req: AuthRequest, res: Response): Promise<void> {
  if (validationErrors(req, res)) return;
  const { email, password } = req.body as { email: string; password: string };
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    res.status(401).json({ success: false, message: "Invalid email or password" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: { id: user._id, name: user.name, email: user.email, createdAt: user.createdAt },
      token: generateToken(user._id)
    }
  });
}

export async function profile(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  res.status(200).json({
    success: true,
    data: {
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        createdAt: req.user.createdAt,
        updatedAt: req.user.updatedAt
      }
    }
  });
}
