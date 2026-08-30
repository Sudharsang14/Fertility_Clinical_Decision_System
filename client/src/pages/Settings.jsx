import { useState } from "react";
import api from "../api/client";

export default function Settings() {
  const [form, setForm] = useState({ old_password: "", new_password: "", confirm_password: "" });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post("/settings/change-password", form);
      setSuccess(res.data.success);
      setForm({ old_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to update password.");
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your account security.</p>
      </div>

      <div className="card" style={{ maxWidth: 420 }}>
        <h3 className="card-title">Change Password</h3>
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Current Password</label>
            <input type="password" value={form.old_password}
              onChange={(e) => setForm({ ...form, old_password: e.target.value })} required />
          </div>
          <div className="field">
            <label>New Password</label>
            <input type="password" value={form.new_password}
              onChange={(e) => setForm({ ...form, new_password: e.target.value })} required />
          </div>
          <div className="field">
            <label>Confirm New Password</label>
            <input type="password" value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} required />
          </div>
          <button type="submit" className="btn-primary full">Update Password</button>
        </form>
      </div>
    </>
  );
}
