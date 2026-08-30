import { Router } from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/users", asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    "SELECT id, username, role, full_name, created_at FROM users ORDER BY created_at"
  );
  res.json({ users: rows });
}));

router.post("/users", asyncHandler(async (req, res) => {
  const { full_name, username, password, role = "doctor" } = req.body;
  if (!full_name || !username || !password) {
    return res.status(400).json({ ok: false, msg: "Fill in all fields." });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      "INSERT INTO users (username, password_hash, role, full_name) VALUES (?,?,?,?)",
      [username, hash, role, full_name]
    );
    res.json({ ok: true, msg: "User created successfully." });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ ok: false, msg: "Username already exists." });
    }
    res.status(500).json({ ok: false, msg: err.message });
  }
}));

router.delete("/users/:id", asyncHandler(async (req, res) => {
  const userId = Number(req.params.id);
  const [[target]] = await pool.query("SELECT role, username FROM users WHERE id = ?", [userId]);
  if (!target) return res.status(404).json({ ok: false, msg: "User not found." });

  if (target.username === req.user.username) {
    return res.status(400).json({ ok: false, msg: "You cannot delete your own account." });
  }
  if (target.role === "admin") {
    const [[{ cnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
    if (cnt <= 1) return res.status(400).json({ ok: false, msg: "Cannot delete the last admin account." });
  }

  await pool.query("DELETE FROM users WHERE id = ?", [userId]);
  res.json({ ok: true, msg: `User '${target.username}' deleted successfully.` });
}));

router.get("/db-status", asyncHandler(async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, msg: "Connected successfully." });
  } catch (err) {
    res.json({ ok: false, msg: err.message });
  }
}));

export default router;
