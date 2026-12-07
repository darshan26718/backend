import { ErrorRequestHandler, RequestHandler } from "express";

export interface ApiError extends Error {
  statusCode?: number;
  code?: number;
  keyValue?: Record<string, unknown>;
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

export const errorMiddleware: ErrorRequestHandler = (error: ApiError, req, res, next) => {
  void next;
  if (error.code === 11000) {
    res.status(409).json({
      success: false,
      message: "This appointment slot is already booked",
      code: "APPOINTMENT_SLOT_CONFLICT"
    });
    return;
  }

  const statusCode = error.statusCode && error.statusCode >= 400 && error.statusCode < 600
    ? error.statusCode
    : 500;

  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : error.message,
    ...(process.env.NODE_ENV === "development" && statusCode !== 500
      ? { detail: error.message }
      : {})
  });
};
