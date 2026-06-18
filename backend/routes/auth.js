import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { sendMail } from "../mailer.js";

const router = Router();

// tv = token version. When a user "logs out everywhere", token_version is
// bumped in the DB and every previously issued token (carrying the old tv)
// is rejected by requireAuth.
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, tv: user.token_version ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Creates a fresh verification token, stores it (24h expiry) and "sends" it.
// There's no SMTP configured in this starter, so the link is printed to the
// backend console — copy it into the browser, or wire up nodemailer later.
async function issueVerification(userId, email) {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    `UPDATE users
       SET verification_token = $1,
           verification_expires = NOW() + INTERVAL '24 hours'
     WHERE id = $2`,
    [token, userId]
  );

  const link = `${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/verify/${token}`;
  console.log("\n📧 Verification link for", email);
  console.log("   ", link, "\n");

  await sendMail({
    to: email,
    subject: "Confirm your email",
    text: `Welcome! Confirm your email by opening this link:\n${link}\n\nThis link expires in 24 hours.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:auto">
        <h2>Confirm your email</h2>
        <p>Welcome! Click the button below to confirm your email address.</p>
        <p><a href="${link}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Confirm email</a></p>
        <p style="color:#6b7280;font-size:13px">Or paste this link: ${link}<br/>This link expires in 24 hours.</p>
      </div>`,
  });
  return link;
}

// POST /api/auth/signup  { name, email, password }
router.post("/signup", async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";
    // Keep only digits from the phone so "71 123 456" and "71-123-456" both work.
    const phone = (req.body.phone || "").replace(/\D/g, "");
    const dateOfBirth = (req.body.dateOfBirth || "").trim();
    const gender = (req.body.gender || "").trim().toLowerCase();

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    // Lebanon: exactly 8 digits (e.g. 71123456).
    if (!/^\d{8}$/.test(phone)) {
      return res.status(400).json({ message: "Phone must be exactly 8 digits (e.g. 71123456)" });
    }
    // Date of birth must be a real date, in the past, and not absurdly old.
    const dob = new Date(dateOfBirth);
    if (!dateOfBirth || Number.isNaN(dob.getTime())) {
      return res.status(400).json({ message: "Please enter a valid date of birth" });
    }
    const age = computeAge(dob);
    if (dob > new Date()) {
      return res.status(400).json({ message: "Date of birth cannot be in the future" });
    }
    if (age < 13 || age > 120) {
      return res.status(400).json({ message: "Age must be between 13 and 120" });
    }
    if (gender !== "male" && gender !== "female") {
      return res.status(400).json({ message: "Please select a gender" });
    }

    const exists = await pool.query("SELECT 1 FROM users WHERE email = $1", [email]);
    if (exists.rowCount > 0) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password, phone, date_of_birth, gender)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, email, phone, date_of_birth, gender, is_verified, token_version, created_at`,
      [name, email, hash, phone, dateOfBirth, gender]
    );

    const user = rows[0];
    await issueVerification(user.id, user.email);

    const token = signToken(user);
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    console.error("signup error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/login  { email, password }
router.post("/login", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const { rows } = await pool.query(
      `SELECT id, name, email, password, phone, date_of_birth, gender, is_verified, token_version, created_at
         FROM users WHERE email = $1`,
      [email]
    );
    const found = rows[0];

    // Same generic message whether the email is missing or the password is wrong.
    if (!found || !(await bcrypt.compare(password, found.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Password is correct — start step 2: email a 6-digit code (valid 10 min).
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = await bcrypt.hash(code, 10);
    await pool.query(
      `UPDATE users
          SET login_code = $1,
              login_code_expires = NOW() + INTERVAL '10 minutes'
        WHERE id = $2`,
      [codeHash, found.id]
    );

    console.log(`\n🔐 Login code for ${found.email}: ${code}\n`);
    await sendMail({
      to: found.email,
      subject: "Your login code",
      text: `Your login verification code is ${code}. It expires in 10 minutes.`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:auto">
          <h2>Your login code</h2>
          <p>Enter this code to finish logging in:</p>
          <p style="font-size:32px;font-weight:700;letter-spacing:6px">${code}</p>
          <p style="color:#6b7280;font-size:13px">This code expires in 10 minutes. If you didn't try to log in, you can ignore this email.</p>
        </div>`,
    });

    // No token yet — the client must call /login/verify with the code.
    return res.json({ mfaRequired: true, email: found.email });
  } catch (err) {
    console.error("login error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/login/verify  { email, code } — step 2 of login
router.post("/login/verify", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const code = (req.body.code || "").trim();

    if (!email || !code) {
      return res.status(400).json({ message: "Email and code are required" });
    }

    const { rows } = await pool.query(
      `SELECT id, name, email, phone, date_of_birth, gender, is_verified, token_version, created_at,
              login_code, login_code_expires
         FROM users WHERE email = $1`,
      [email]
    );
    const found = rows[0];

    const expired =
      !found ||
      !found.login_code ||
      !found.login_code_expires ||
      new Date(found.login_code_expires) < new Date();

    if (expired) {
      return res.status(401).json({ message: "Code expired — please log in again" });
    }
    if (!(await bcrypt.compare(code, found.login_code))) {
      return res.status(401).json({ message: "Incorrect code" });
    }

    // Code is valid — clear it and issue the real token.
    await pool.query(
      "UPDATE users SET login_code = NULL, login_code_expires = NULL WHERE id = $1",
      [found.id]
    );

    const token = signToken(found);
    return res.json({ token, user: publicUser(found) });
  } catch (err) {
    console.error("login/verify error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// GET /api/auth/verify/:token  (public) — confirms an email address
router.get("/verify/:token", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id FROM users
        WHERE verification_token = $1
          AND verification_expires > NOW()`,
      [req.params.token]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: "This verification link is invalid or has expired" });
    }

    await pool.query(
      `UPDATE users
          SET is_verified = TRUE,
              verification_token = NULL,
              verification_expires = NULL
        WHERE id = $1`,
      [rows[0].id]
    );
    return res.json({ message: "Email verified successfully" });
  } catch (err) {
    console.error("verify error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/resend-verification  (protected)
router.post("/resend-verification", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, email, is_verified FROM users WHERE id = $1",
      [req.user.id]
    );
    const user = rows[0];
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.is_verified) return res.json({ message: "Your email is already verified" });

    await issueVerification(user.id, user.email);
    return res.json({ message: "Verification email sent (check the backend console)" });
  } catch (err) {
    console.error("resend error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/logout-all  (protected) — invalidates every existing token
router.post("/logout-all", requireAuth, async (req, res) => {
  try {
    await pool.query(
      "UPDATE users SET token_version = token_version + 1 WHERE id = $1",
      [req.user.id]
    );
    return res.json({ message: "Logged out of all devices" });
  } catch (err) {
    console.error("logout-all error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/forgot-password  { email }
// Always responds the same way, so it can't be used to discover which emails
// are registered. If the account exists, a reset link is "sent" (logged).
router.post("/forgot-password", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const generic = { message: "If that email exists, a reset link has been sent" };
    if (!email) return res.status(400).json({ message: "Email is required" });

    const { rows } = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    const user = rows[0];
    if (!user) return res.json(generic);

    const token = crypto.randomBytes(32).toString("hex");
    await pool.query(
      `UPDATE users
          SET reset_token = $1,
              reset_expires = NOW() + INTERVAL '30 minutes'
        WHERE id = $2`,
      [token, user.id]
    );

    const link = `${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/reset/${token}`;
    console.log("\n🔑 Password reset link for", email);
    console.log("   ", link, "\n");

    await sendMail({
      to: email,
      subject: "Reset your password",
      text: `Someone requested a password reset. Open this link to choose a new password:\n${link}\n\nThis link expires in 30 minutes. If this wasn't you, ignore this email.`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:auto">
          <h2>Reset your password</h2>
          <p>Click the button below to choose a new password.</p>
          <p><a href="${link}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Reset password</a></p>
          <p style="color:#6b7280;font-size:13px">Or paste this link: ${link}<br/>This link expires in 30 minutes. If this wasn't you, you can ignore this email.</p>
        </div>`,
    });

    return res.json(generic);
  } catch (err) {
    console.error("forgot-password error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// POST /api/auth/reset-password  { token, password }
// Sets a new password and bumps token_version so any old sessions are killed.
router.post("/reset-password", async (req, res) => {
  try {
    const token = req.body.token || "";
    const password = req.body.password || "";

    if (!token || !password) {
      return res.status(400).json({ message: "Token and new password are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const { rows } = await pool.query(
      "SELECT id FROM users WHERE reset_token = $1 AND reset_expires > NOW()",
      [token]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: "This reset link is invalid or has expired" });
    }

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `UPDATE users
          SET password = $1,
              reset_token = NULL,
              reset_expires = NULL,
              token_version = token_version + 1
        WHERE id = $2`,
      [hash, rows[0].id]
    );

    return res.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("reset-password error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

// GET /api/auth/me  (protected) — returns the current user from the token
router.get("/me", requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id, name, email, phone, date_of_birth, gender, is_verified, created_at FROM users WHERE id = $1",
    [req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ message: "User not found" });
  return res.json({ user: publicUser(rows[0]) });
});

// Returns whole years between a birth date and today.
function computeAge(dob) {
  const birth = dob instanceof Date ? dob : new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

// Strips sensitive/internal fields before sending a user to the client.
function publicUser(u) {
  // date_of_birth already arrives as a "YYYY-MM-DD" string (see db.js type parser).
  const dob = u.date_of_birth ? String(u.date_of_birth).slice(0, 10) : null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || null,
    date_of_birth: dob,
    age: dob ? computeAge(dob) : null,
    gender: u.gender || null,
    is_verified: u.is_verified,
    created_at: u.created_at,
  };
}

export default router;
