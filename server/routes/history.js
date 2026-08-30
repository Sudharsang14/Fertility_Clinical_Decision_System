import { Router } from "express";
import { pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  const { search = "", mine_only } = req.query;
  const isAdmin = req.user.role === "admin";
  const docFilter = isAdmin ? (mine_only === "1" ? req.user.username : "") : req.user.username;

  const conditions = [];
  const params = [];
  if (search) { conditions.push("patient_name LIKE ?"); params.push(`%${search}%`); }
  if (docFilter) { conditions.push("doctor_username = ?"); params.push(docFilter); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.query(
    `SELECT * FROM patient_history ${where} ORDER BY created_at DESC LIMIT 500`,
    params
  );
  res.json({ rows, mine_only: isAdmin ? mine_only === "1" : true, role: req.user.role });
}));

router.get("/csv", requireAuth, asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === "admin";
  const docFilter = isAdmin ? "" : req.user.username;
  const params = [];
  const where = docFilter ? "WHERE doctor_username = ?" : "";
  if (docFilter) params.push(docFilter);

  const [rows] = await pool.query(
    `SELECT * FROM patient_history ${where} ORDER BY created_at DESC LIMIT 500`,
    params
  );
  if (!rows.length) return res.status(404).send("No data");

  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")),
  ].join("\n");

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=patient_records.csv");
  res.send(csv);
}));

export default router;
