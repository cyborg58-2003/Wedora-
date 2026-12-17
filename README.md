# Wedora — Multi-Vendor Marriage Hall & Event Management Platform

Full-stack web and mobile (Android via Capacitor) platform built with **React 18 + Vite + Tailwind CSS v4** (`client/`) and **Laravel 12 + MySQL** (`server/`).

## Implemented Modules
- **M1 — Vendor Verification, Login & Registration** (`/login`, `/register`, `/verify-otp`, `/vendor-verification`)
- **M2 — Multi-Hall Owner Dashboard** (`/owner`)
- **M6 — Booking, Contract & Calendar Engine** (`/bookings`)
- **M9 — Main Admin Panel** (`/admin`)

## Tech Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, React Router v7, Axios, Capacitor 6 (Android)
- **Backend:** Laravel 12 (PHP 8.2), Sanctum, MySQL
- **Excluded / Future AI Starter:** `excluded/ai-service/` (Python FastAPI)

## Quick Start
1. **Backend (`server/`):** Copy `.env.example` to `.env`, configure MySQL & SMTP, then run:
   ```bash
   composer install
   php artisan migrate --seed
   php artisan serve --host=127.0.0.1 --port=8000
   ```
2. **Frontend (`client/`):**
   ```bash
   npm install
   npm run dev
   ```
