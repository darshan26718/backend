import { Router } from "express";
import { body } from "express-validator";
import { authMiddleware } from "../middleware/authMiddleware";
import {
  cancelAppointment,
  createAppointment,
  getAppointment,
  getAvailableSlots,
  listAppointments,
  updateAppointment
} from "../controllers/appointmentController";

const router = Router();

router.use(authMiddleware);

router.get("/", listAppointments);

router.post(
  "/",
  [
    body("appointmentDate").notEmpty().withMessage("appointmentDate is required"),
    body("appointmentTime").notEmpty().withMessage("appointmentTime is required")
  ],
  createAppointment
);

router.get("/available-slots", getAvailableSlots);
router.get("/:id", getAppointment);

router.put(
  "/:id",
  [
    body("appointmentDate").notEmpty().withMessage("appointmentDate is required"),
    body("appointmentTime").notEmpty().withMessage("appointmentTime is required")
  ],
  updateAppointment
);

router.patch("/:id/cancel", cancelAppointment);

export default router;
