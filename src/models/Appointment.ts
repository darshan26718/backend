import mongoose, { Document, Model, Schema, Types } from "mongoose";

export type AppointmentStatus = "Pending" | "Confirmed" | "Cancelled" | "Completed";

export interface IAppointment {
  userId: Types.ObjectId;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAppointmentDocument extends IAppointment, Document {}

const appointmentSchema = new Schema<IAppointmentDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    appointmentDate: { type: String, required: true },
    appointmentTime: { type: String, required: true },
    status: {
      type: String,
      enum: ["Pending", "Confirmed", "Cancelled", "Completed"],
      default: "Pending",
      required: true
    },
    isActive: { type: Boolean, default: true, required: true }
  },
  { timestamps: true }
);

appointmentSchema.index(
  { appointmentDate: 1, appointmentTime: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true }
  }
);

export const Appointment: Model<IAppointmentDocument> =
  mongoose.models.Appointment ||
  mongoose.model<IAppointmentDocument>("Appointment", appointmentSchema);
