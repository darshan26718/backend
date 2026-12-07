import { Response } from "express";
import { validationResult } from "express-validator";
import { Types } from "mongoose";
import { Appointment, IAppointmentDocument, AppointmentStatus } from "../models/Appointment";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  isPastAppointment,
  isValidDate,
  isValidTime,
  minutesToTime,
  timeToMinutes
} from "../utils/dateValidation";

const VALID_STATUSES: AppointmentStatus[] = ["Pending", "Confirmed", "Cancelled", "Completed"];

function sendValidationErrors(req: AuthRequest, res: Response): boolean {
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

function validateSlot(req: AuthRequest, res: Response): boolean {
  if (sendValidationErrors(req, res)) return false;
  const { appointmentDate, appointmentTime } = req.body as {
    appointmentDate: string;
    appointmentTime: string;
  };
  const timeZone = process.env.TIME_ZONE || "Asia/Kolkata";
  if (!isValidDate(appointmentDate)) {
    res.status(400).json({ success: false, message: "appointmentDate must be a valid date in YYYY-MM-DD format" });
    return false;
  }
  if (!isValidTime(appointmentTime)) {
    res.status(400).json({ success: false, message: "appointmentTime must be a valid HH:mm 24-hour time" });
    return false;
  }
  if (isPastAppointment(appointmentDate, appointmentTime, timeZone)) {
    res.status(400).json({ success: false, message: "Appointment date and time cannot be in the past" });
    return false;
  }
  return true;
}

function appointmentPayload(appointment: IAppointmentDocument) {
  return {
    id: appointment._id,
    userId: appointment.userId,
    appointmentDate: appointment.appointmentDate,
    appointmentTime: appointment.appointmentTime,
    status: appointment.status,
    isActive: appointment.isActive,
    createdAt: appointment.createdAt,
    updatedAt: appointment.updatedAt
  };
}

function getParamId(req: AuthRequest): string | undefined {
  const value = req.params.id;
  return typeof value === "string" ? value : undefined;
}

export async function listAppointments(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "10"), 10) || 10));
  const status = req.query.status as string | undefined;

  if (status && !VALID_STATUSES.includes(status as AppointmentStatus)) {
    res.status(400).json({
      success: false,
      message: `status must be one of: ${VALID_STATUSES.join(", ")}`
    });
    return;
  }

  const [appointments, total] = status
    ? await Promise.all([
        Appointment.find()
          .where("userId").equals(req.user._id)
          .where("status").equals(status as AppointmentStatus)
          .sort({ appointmentDate: 1, appointmentTime: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean<IAppointmentDocument[]>(),
        Appointment.countDocuments()
          .where("userId").equals(req.user._id)
          .where("status").equals(status as AppointmentStatus)
      ])
    : await Promise.all([
        Appointment.find()
          .where("userId").equals(req.user._id)
          .sort({ appointmentDate: 1, appointmentTime: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean<IAppointmentDocument[]>(),
        Appointment.countDocuments().where("userId").equals(req.user._id)
      ]);

  res.status(200).json({
    success: true,
    data: {
      appointments: appointments.map(appointmentPayload),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    }
  });
}

export async function createAppointment(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  if (!validateSlot(req, res)) return;
  const appointment = await Appointment.create({
    userId: req.user._id,
    appointmentDate: req.body.appointmentDate,
    appointmentTime: req.body.appointmentTime,
    status: "Pending",
    isActive: true
  });
  res.status(201).json({
    success: true,
    message: "Appointment booked successfully",
    data: { appointment: appointmentPayload(appointment) }
  });
}

export async function getAvailableSlots(req: AuthRequest, res: Response): Promise<void> {
  const date = String(req.query.date || "");
  const timeZone = process.env.TIME_ZONE || "Asia/Kolkata";
  if (!isValidDate(date)) {
    res.status(400).json({ success: false, message: "date must be a valid YYYY-MM-DD value" });
    return;
  }

  const startTime = process.env.BUSINESS_START_TIME || "09:00";
  const endTime = process.env.BUSINESS_END_TIME || "17:00";
  const duration = Number.parseInt(process.env.SLOT_DURATION_MINUTES || "30", 10);
  if (!isValidTime(startTime) || !isValidTime(endTime) || duration <= 0 || duration > 1440) {
    res.status(500).json({ success: false, message: "Business hours configuration is invalid" });
    return;
  }

  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start >= end) {
    res.status(500).json({ success: false, message: "Business hours configuration is invalid" });
    return;
  }

  const activeAppointments = await Appointment.find({
    appointmentDate: date,
    isActive: true
  }).select("appointmentTime");

  const booked = new Set(activeAppointments.map((appointment) => appointment.appointmentTime));
  const available: string[] = [];
  for (let minutes = start; minutes < end; minutes += duration) {
    const time = minutesToTime(minutes);
    if (!booked.has(time) && !isPastAppointment(date, time, timeZone)) {
      available.push(time);
    }
  }

  res.status(200).json({
    success: true,
    data: { date, timeZone, businessHours: { start: startTime, end: endTime }, slotDurationMinutes: duration, availableSlots: available }
  });
}

export async function getAppointment(req: AuthRequest, res: Response): Promise<void> {
  const appointmentId = getParamId(req);
  if (!req.user || !appointmentId || !Types.ObjectId.isValid(appointmentId)) {
    res.status(req.user ? 404 : 401).json({ success: false, message: req.user ? "Appointment not found" : "Unauthorized" });
    return;
  }
  const appointment = await Appointment.findOne({ _id: appointmentId, userId: req.user._id });
  if (!appointment) {
    res.status(404).json({ success: false, message: "Appointment not found" });
    return;
  }
  res.status(200).json({ success: true, data: { appointment: appointmentPayload(appointment) } });
}

export async function updateAppointment(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  const appointmentId = getParamId(req);
  if (!appointmentId || !Types.ObjectId.isValid(appointmentId)) {
    res.status(404).json({ success: false, message: "Appointment not found" });
    return;
  }
  if (!validateSlot(req, res)) return;

  const existing = await Appointment.findOne({ _id: appointmentId, userId: req.user._id });
  if (!existing) {
    res.status(404).json({ success: false, message: "Appointment not found" });
    return;
  }
  if (!["Pending", "Confirmed"].includes(existing.status) || !existing.isActive) {
    res.status(400).json({
      success: false,
      message: `Cancelled or completed appointments cannot be updated`
    });
    return;
  }

  try {
    const updated = await Appointment.findOneAndUpdate(
      { _id: existing._id, userId: req.user._id, status: { $in: ["Pending", "Confirmed"] }, isActive: true },
      {
        $set: {
          appointmentDate: req.body.appointmentDate,
          appointmentTime: req.body.appointmentTime
        }
      },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(404).json({ success: false, message: "Appointment not found or is no longer eligible for update" });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Appointment updated successfully",
      data: { appointment: appointmentPayload(updated) }
    });
  } catch (error) {
    throw error;
  }
}

export async function cancelAppointment(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }
  const appointmentId = getParamId(req);
  if (!appointmentId || !Types.ObjectId.isValid(appointmentId)) {
    res.status(404).json({ success: false, message: "Appointment not found" });
    return;
  }
  const existing = await Appointment.findOne({ _id: appointmentId, userId: req.user._id });
  if (!existing) {
    res.status(404).json({ success: false, message: "Appointment not found" });
    return;
  }
  if (existing.status === "Cancelled" || !existing.isActive) {
    res.status(400).json({ success: false, message: "Appointment has already been cancelled" });
    return;
  }
  if (existing.status === "Completed") {
    res.status(400).json({ success: false, message: "Completed appointments cannot be cancelled" });
    return;
  }

  existing.status = "Cancelled";
  existing.isActive = false;
  await existing.save();
  res.status(200).json({
    success: true,
    message: "Appointment cancelled successfully",
    data: { appointment: appointmentPayload(existing) }
  });
}
