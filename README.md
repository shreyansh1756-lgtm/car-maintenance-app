# Car Maintenance App

A full-stack web application for tracking vehicles and their maintenance history — add vehicles, log service records, and view maintenance history per vehicle.

## Tech Stack

- **Frontend:** React
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas (cloud-hosted)
- **Login:** bcrypt password hashes and JWT tokens
- **Logging:** Morgan (HTTP request logging)
- **Containerization:** Docker

## Features

- Demo mode: sample cars without an account, private to each visitor and deleted after about a day
- Accounts: each person sees only their own vehicles and records
- Add and view vehicles (brand, model, year, mileage)
- Log maintenance records per vehicle (service type, date, cost)
- Request logging via Morgan middleware
- `/health` endpoint for uptime/monitoring checks
- Dockerized backend for consistent, portable deployment

## Getting Started

### Prerequisites
- Node.js and npm installed
- A MongoDB Atlas cluster (or any MongoDB connection string)

### Backend Setup

    cd backend
    npm install

Copy `.env.example` to `.env` inside `backend/` and fill in your own values:

    MONGO_URI=your-mongodb-connection-string
    PORT=5000
    JWT_SECRET=at-least-32-random-characters
    CORS_ORIGIN=https://your-frontend.example   # optional

To make a secret:

    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

Vehicles added before logins existed have no owner and are hidden. To give them to an account, register it, set `CLAIM_VEHICLES_FOR=that_username`, and restart.

Run the backend:

    npm start

### Frontend Setup

    npm install
    npm start

Opens on http://localhost:3000. Set `REACT_APP_API_URL=http://localhost:5000` in a `.env` file in the project root to use your local backend.

### Tests

    cd backend && npm test      # API validation and error handling (database calls are mocked)
    TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test   # in backend/, also runs the login tests on a real database
    npm test                    # health score and page tests

### Running with Docker

    cd backend
    docker build -t car-maintenance-backend .
    docker run -p 5000:5000 --env-file .env car-maintenance-backend

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|--------------|
| GET | `/health` | Uptime and database status (503 if the database is down) |
| POST | `/register` | Create an account, returns a token |
| POST | `/login` | Log in, returns a token |
| POST | `/demo` | Start a demo with sample cars, returns a token |
| GET | `/vehicles` | List your vehicles |
| POST | `/addVehicle` | Add a new vehicle |
| GET | `/maintenance/:vehicleId` | Get maintenance records for a vehicle |
| POST | `/addMaintenance` | Add a maintenance record |

Everything below `/demo` needs the header `Authorization: Bearer <token>`. Invalid input returns `400` with a message per field.

## Known limitations

- There is no password reset.
- Service intervals are fixed (180 days for a brake check, 90 days for everything else).
