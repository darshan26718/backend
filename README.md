# Appointment Booking System Backend

A complete Node.js REST API for authenticated appointment booking using Express, TypeScript, MongoDB and Mongoose.

## Features

- JWT signup, login and profile APIs
- bcrypt password hashing
- User-owned appointment CRUD
- Active-slot uniqueness enforced by a MongoDB partial compound unique index
- Pagination and status filtering
- Configurable business hours and slot duration
- Centralized validation and error responses
- Cancellation and slot release
- Atomic appointment rescheduling
- Postman collection with success and failure cases

## Technology Stack

- Node.js
- Express.js
- TypeScript
- MongoDB and Mongoose
- bcryptjs
- JSON Web Token
- express-validator
- dotenv
- cors

## Folder Structure

```text
src/
  config/db.ts
  models/User.ts
  models/Appointment.ts
  controllers/authController.ts
  controllers/appointmentController.ts
  routes/authRoutes.ts
  routes/appointmentRoutes.ts
  middleware/authMiddleware.ts
  middleware/errorMiddleware.ts
  utils/generateToken.ts
  utils/dateValidation.ts
  app.ts
  server.ts
postman/Appointment-Booking.postman_collection.json
```

## Prerequisites

- Node.js 18 or newer
- npm
- MongoDB Community Server or MongoDB Atlas

## Installation

```powershell
cd C:\Users\acer\Desktop\project
npm install
Copy-Item .env.example .env
npm run build
npm run dev
```

Create `.env` only from `.env.example`. Never commit the real `.env`.

## Environment Variables

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/appointment_booking` | MongoDB connection |
| `JWT_SECRET` | random secret | JWT signing key |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `BUSINESS_START_TIME` | `09:00` | First possible slot |
| `BUSINESS_END_TIME` | `17:00` | End of working period |
| `SLOT_DURATION_MINUTES` | `30` | Slot interval |
| `TIME_ZONE` | `Asia/Kolkata` | Wall-clock timezone policy |

The system uses wall-clock date and time values in `TIME_ZONE`; it never compares browser/local machine dates. Dates and times are stored as normalized `YYYY-MM-DD` and `HH:mm` strings. `Asia/Kolkata` is UTC+05:30 and the `.env.example` default.

## MongoDB Configuration

For local MongoDB:

```powershell
mongod --dbpath C:\data\db
```

Or use MongoDB Atlas and set `MONGODB_URI` to your Atlas connection string.

The unique partial index is created automatically by Mongoose at startup:

```text
{ appointmentDate: 1, appointmentTime: 1 }
partialFilterExpression: { isActive: true }
unique: true
```

Only active appointments occupy a slot. Cancelled and completed appointments set `isActive=false`, so MongoDB does not include them in the unique index.

### Concurrency and transactions

Booking creation relies on MongoDB's unique index. Two simultaneous active inserts for the same date/time allow one insert and return duplicate-key code `11000` for the other, mapped to HTTP 409.

Appointment updates change both slot fields in a single `findOneAndUpdate` operation. MongoDB enforces the partial unique index during that atomic operation; if the new slot is occupied, the entire document update fails and the old slot remains intact. This strategy works on standalone MongoDB and replica sets without a transaction.

MongoDB transactions require a replica set or sharded cluster. This API's atomic rescheduling does not require a transaction, so standalone MongoDB is sufficient. To use transactions elsewhere, start MongoDB as a replica set and ensure the application connection URI targets the replica set.

## Run the API

```powershell
npm run dev
```

Production build:

```powershell
npm run build
npm start
```

Health check:

```text
GET http://localhost:5000/health
```

## Authentication

Send protected requests with:

```text
Authorization: Bearer <JWT>
```

## API Endpoints

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | No | Create account |
| POST | `/api/auth/login` | No | Log in |
| GET | `/api/auth/profile` | Yes | Get current user |
| GET | `/api/appointments` | Yes | List own appointments |
| POST | `/api/appointments` | Yes | Create appointment |
| GET | `/api/appointments/available-slots?date=YYYY-MM-DD` | Yes | List available slots |
| GET | `/api/appointments/:id` | Yes | Get owned appointment |
| PUT | `/api/appointments/:id` | Yes | Reschedule Pending or Confirmed appointment |
| PATCH | `/api/appointments/:id/cancel` | Yes | Cancel and release slot |

## Sample Bodies

Signup:

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "StrongPass123"
}
```

Login:

```json
{
  "email": "test@example.com",
  "password": "StrongPass123"
}
```

Create appointment:

```json
{
  "appointmentDate": "2027-01-15",
  "appointmentTime": "10:00"
}
```

Example success:

```json
{
  "success": true,
  "message": "Appointment booked successfully",
  "data": {
    "appointment": {
      "id": "64f...",
      "appointmentDate": "2027-01-15",
      "appointmentTime": "10:00",
      "status": "Pending",
      "isActive": true
    }
  }
}
```

Example conflict:

```json
{
  "success": false,
  "message": "This appointment slot is already booked",
  "code": "APPOINTMENT_SLOT_CONFLICT"
}
```

## Booking Rules

- Each active date/time pair is unique.
- Past dates and past or current times are rejected.
- Pending or Confirmed appointments may be rescheduled.
- Cancelled or completed appointments cannot be updated.
- Cancellation changes status to `Cancelled` and sets `isActive=false`.
- Completed and cancelled appointments do not block slots.
- Users can only view, update or cancel their own appointments.

## Postman Testing

1. Import `postman/Appointment-Booking.postman_collection.json`.
2. Confirm collection variable `baseUrl` is `http://localhost:5000`.
3. Run `Signup - Success`, or use an existing account.
4. Run `Login - Success`; its test script saves the JWT to collection variable `token`.
5. Create an appointment. The create success test saves `appointmentId`.
6. Run protected and failure requests.

The collection includes duplicate email, invalid password, missing/invalid JWT, invalid date/time, past appointment, duplicate slot, ownership, cancellation, and rescheduling cases. Test simultaneous bookings by running two duplicate create requests or separate Postman Runner users against the same slot; exactly one should receive `201` and the rest `409`.

## Frontend

The React frontend is contained in `frontend/`.

Install and start it in a separate terminal:

```powershell
cd C:\Users\acer\Desktop\project\frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`.

The frontend sends API requests to `VITE_API_URL`; the default is `http://localhost:5000/api`.

Run both projects together:

Terminal 1:

```powershell
cd C:\Users\acer\Desktop\project
npm run dev
```

Terminal 2:

```powershell
cd C:\Users\acer\Desktop\project\frontend
npm run dev
```

Build the frontend for production:

```powershell
cd C:\Users\acer\Desktop\project\frontend
npm run build
npm run preview
```
