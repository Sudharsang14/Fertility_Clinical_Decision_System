import { Router } from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.post("/change-password", requireAuth, asyncHandler(async (req, res) => {
  const { old_password, new_password, confirm_password } = req.body;
  if (!old_password || !new_password || !confirm_password) {
    return res.status(400).json({ error: "Fill in all fields." });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  if (new_password !== confirm_password) {
    return res.status(400).json({ error: "Passwords do not match." });
  }

  const [[user]] = await pool.query("SELECT * FROM users WHERE username = ?", [req.user.username]);
  if (!user || !(await bcrypt.compare(old_password, user.password_hash))) {
    return res.status(400).json({ error: "Current password is incorrect." });
  }

  const hash = await bcrypt.hash(new_password, 10);
  await pool.query("UPDATE users SET password_hash = ? WHERE username = ?", [hash, req.user.username]);
  res.json({ success: "Password updated." });
}));

export default router;
