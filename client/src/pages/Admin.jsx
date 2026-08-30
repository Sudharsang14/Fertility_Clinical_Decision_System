import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Admin() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [dbStatus, setDbStatus] = useState(null);
  const [form, setForm] = useState({ full_name: "", username: "", password: "", role: "doctor" });
  const [msg, setMsg] = useState(null);

  const [loadError, setLoadError] = useState(null);

  async function load() {
    try {
      const [u, d] = await Promise.all([
        api.get("/admin/users"),
        api.get("/admin/db-status"),
      ]);
      setUsers(u.data.users);
      setDbStatus(d.data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err?.response?.data?.error || "Failed to load admin data.");
    }
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await api.post("/admin/users", form);
      setMsg({ type: "success", text: res.data.msg });
      setForm({ full_name: "", username: "", password: "", role: "doctor" });
      load();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.msg || "Failed to create user." });
    }
  }

  async function handleDelete(u) {
    if (!confirm(`Delete user '${u.username}'?`)) return;
    try {
      const res = await api.delete(`/admin/users/${u.id}`);
      setMsg({ type: "success", text: res.data.msg });
      load();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.msg || "Failed to delete user." });
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Admin Panel</h1>
        <p>Manage user accounts and check system status.</p>
      </div>

      {loadError && <div className="alert alert-error">{loadError}</div>}

      {dbStatus && (
        <div className={`db-status ${dbStatus.ok ? "ok" : "err"}`}>
          <span className="db-dot" /> Database: {dbStatus.msg}
        </div>
      )}

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="two-col">
        <div className="card">
          <h3 className="card-title">Create User</h3>
          <form onSubmit={handleCreate}>
            <div className="field">
              <label>Full Name</label>
              <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            </div>
            <div className="field">
              <label>Username</label>
              <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
            </div>
            <div className="field">
              <label>Password</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            </div>
            <div className="field">
              <label>Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="doctor">Doctor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button type="submit" className="btn-primary full">Create User</button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">All Users</h3>
          <table className="data-table">
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.full_name}</td>
                  <td>{u.username}</td>
                  <td><span className={`badge ${u.role === "admin" ? "badge-blue" : "badge-sage"}`}>{u.role}</span></td>
                  <td>
                    {u.username !== user?.username && (
                      <button className="btn-danger" onClick={() => handleDelete(u)}>Delete</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
