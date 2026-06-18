# Login / Signup App

Full-stack authentication app:

- **Frontend:** React (Vite) + React Router
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (managed via pgAdmin)
- **Auth:** JWT tokens + bcrypt-hashed passwords

---

## 1. Set up the database in pgAdmin

1. Open **pgAdmin** and connect to your PostgreSQL server.
2. Right-click **Databases → Create → Database…**
3. Name it `login_app` and save.

That's it — the backend creates the `users` table automatically on startup.
(If you prefer to do it manually, open the Query Tool on `login_app` and run
the contents of [backend/schema.sql](backend/schema.sql).)

---

## 2. Configure & run the backend

```bash
cd backend
npm install
```

Open `backend/.env` and set your real PostgreSQL password (and a random
`JWT_SECRET`):

```
PGPASSWORD=your_actual_postgres_password
JWT_SECRET=some_long_random_string
```

Start it:

```bash
npm run dev      # auto-restarts on changes
# or: npm start
```

Backend runs at **http://localhost:5000**.

---

## 3. Run the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://localhost:5173**. Open it in your browser.

---

## How it works

- **Sign up** → `POST /api/auth/signup` creates a user (password hashed with
  bcrypt), returns a JWT.
- **Log in** → `POST /api/auth/login` checks the password, returns a JWT.
- The token is stored in `localStorage`; `GET /api/auth/me` validates it and
  loads the current user.
- The `/` (Dashboard) route is protected — it redirects to `/login` when not
  authenticated.

## API endpoints

| Method | Path               | Body                        | Description            |
| ------ | ------------------ | --------------------------- | ---------------------- |
| POST   | `/api/auth/signup` | `{ name, email, password }` | Create account         |
| POST   | `/api/auth/login`  | `{ email, password }`       | Log in                 |
| GET    | `/api/auth/me`     | — (Bearer token)            | Get current user       |
