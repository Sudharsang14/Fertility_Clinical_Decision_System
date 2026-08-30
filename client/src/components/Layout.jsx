import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/login");
    }
  }

  const initials = (user?.full_name || user?.username || "").slice(0, 2).toUpperCase();

  return (
    <>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">🏥</div>
          <div className="sidebar-brand-name">
            FertilityCare
            <span>Clinical Decision System</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">Main</div>
          <NavLink to="/home" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <span className="nav-icon">🏠</span> Home
          </NavLink>
          <NavLink to="/prediction" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <span className="nav-icon">🔬</span> Prediction
          </NavLink>
          <NavLink to="/history" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <span className="nav-icon">📜</span> Patient History
          </NavLink>
          {user?.role === "admin" && (
            <>
              <div className="nav-section-label">Admin</div>
              <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
                <span className="nav-icon">🔧</span> Admin Panel
              </NavLink>
            </>
          )}
          <div className="nav-section-label">Account</div>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <span className="nav-icon">⚙️</span> Settings
          </NavLink>
        </nav>
        <div className="sidebar-user">
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{user?.full_name || user?.username}</div>
            <div className="user-role">{user?.role}</div>
          </div>
          <button className="logout-btn" onClick={handleLogout} title="Logout">⎋ Logout</button>
        </div>
      </aside>
      <main className="main-content">{children}</main>
    </>
  );
}
