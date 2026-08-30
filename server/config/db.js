import mysql from "mysql2/promise";
import "dotenv/config";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "fertility_db",
  waitForConnections: true,
  connectionLimit: 10,
});

/**
 * Creates the database (if missing) and required tables.
 * Mirrors the schema from the original Flask app's db/database.py.
 */
export async function initDb() {
  const rootConn = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  });

  const dbName = process.env.DB_NAME || "fertility_db";
  await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await rootConn.end();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      username      VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role          ENUM('doctor','admin') DEFAULT 'doctor',
      full_name     VARCHAR(200),
      created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS patient_history (
      id                INT AUTO_INCREMENT PRIMARY KEY,
      patient_name      VARCHAR(200) NOT NULL,
      age               INT,
      bmi               FLOAT,
      amh               FLOAT,
      fsh               FLOAT,
      lh                FLOAT,
      diagnosis         VARCHAR(100),
      previous_failures INT,
      predicted_success FLOAT,
      ml_treatment      VARCHAR(100),
      final_treatment   VARCHAR(100),
      override_reason   TEXT,
      doctor_username   VARCHAR(100),
      created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_patient_name (patient_name),
      INDEX idx_doctor (doctor_username),
      INDEX idx_created_at (created_at)
    )
  `);

  await seedDefaultAdmin();
}

async function seedDefaultAdmin() {
  const bcrypt = (await import("bcrypt")).default;
  const [rows] = await pool.query("SELECT COUNT(*) AS cnt FROM users");
  if (rows[0].cnt === 0) {
    const hash = await bcrypt.hash("admin123", 10);
    await pool.query(
      "INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)",
      ["admin", hash, "admin", "System Administrator"]
    );
    console.log("[DB] Seeded default admin account (admin / admin123) — change this password.");
  }
}
