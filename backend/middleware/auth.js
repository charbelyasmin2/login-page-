import jwt from "jsonwebtoken";
import { pool } from "../db.js";

// Verifies the "Authorization: Bearer <token>" header.
// Also checks the token's version against the DB so that "log out everywhere"
// (which bumps token_version) instantly invalidates all older tokens.
// On success, attaches the decoded payload to req.user and calls next().
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  try {
    const { rows } = await pool.query(
      "SELECT token_version FROM users WHERE id = $1",
      [decoded.id]
    );
    if (!rows[0] || rows[0].token_version !== decoded.tv) {
      return res.status(401).json({ message: "Session expired, please log in again" });
    }
  } catch (err) {
    console.error("auth check error:", err);
    return res.status(500).json({ message: "Something went wrong" });
  }

  req.user = decoded;
  next();
}
