import { Router } from "express";
import { body } from "express-validator";
import { signup, login, profile } from "../controllers/authController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.post(
  "/signup",
  [
    body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 100 }),
    body("email").trim().isEmail().withMessage("A valid email is required").normalizeEmail(),
    body("password")
      .isLength({ min: 8, max: 128 }).withMessage("Password must be at least 8 characters")
      .matches(/[a-z]/).withMessage("Password must contain a lowercase letter")
      .matches(/[A-Z]/).withMessage("Password must contain an uppercase letter")
      .matches(/\d/).withMessage("Password must contain a number")
  ],
  signup
);

router.post(
  "/login",
  [
    body("email").trim().isEmail().withMessage("A valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required")
  ],
  login
);

router.get("/profile", authMiddleware, profile);

export default router;
