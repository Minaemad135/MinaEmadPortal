import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { PAGE_PERM, can, logout } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import useAuth from "../hooks/useAuth.js";
import useFocusTrap from "../hooks/useFocusTrap.js";
import ThemeToggle from "./ThemeToggle.jsx";
import Pet from "./Pet.jsx";
import Toaster from "./Toaster.jsx";
import ConfirmHost from "./ConfirmHost.jsx";

const NAV = [
  { to: "/", label: "Home", perm: PAGE_PERM.home, end: true },
  { to: "/attendance", label: "Attendance", perm: PAGE_PERM.attendance },
  { to: "/points", label: "Points", perm: PAGE_PERM.points },
  { to: "/todo", label: "Todo", perm: PAGE_PERM.todo },
  { to: "/logs", label: "Logs", perm: PAGE_PERM.logs },
  { to: "/settings", label: "Settings", perm: PAGE_PERM.settings },
];

function formatLogoName(name) {
  if (!name || typeof name !== "string") return "MinaEmad";
  const trimmed = name.trim();
  if (!trimmed) return "MinaEmad";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (!parts.length) return "MinaEmad";
  let base = parts[0].replace(/[^A-Za-z]/g, "");
  if (!base) return "MinaEmad";
  base = base.charAt(0).toUpperCase() + base.slice(1).toLowerCase();
  if (base.length > 11) base = base.slice(0, 11);
  return base;
}

export default function Layout() {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navRef = useRef(null);
  useFocusTrap(navRef, open);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle("nav-open", open);
    return () => document.body.classList.remove("nav-open");
  }, [open]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    function onResize() {
      if (window.innerWidth > 900) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const display = formatLogoName(auth.user?.name);
  const links = NAV.filter((item) => can(item.perm));

  function onLogout() {
    const user = logout();
    log("auth.logout", {
      username: user ? user.name : "unknown",
      userId: user ? user.id : null,
    });
  }

  return (
    <>
      <button
        className="menu-toggle"
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="siteNav"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "\u00d7" : "\u2630"}
      </button>

      <nav
        ref={navRef}
        className={"sidebar" + (open ? " open" : "")}
        id="siteNav"
        aria-label="Main navigation"
      >
        <Link to="/" className="logo">
          <span className="logo-mark">{display.charAt(0).toUpperCase()}</span>
          <span className="logo-text">{display}</span>
        </Link>
        <ul className="nav-links" id="navLinks">
          {links.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? "active" : undefined)}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-actions">
          <ThemeToggle />
        </div>
        {auth.user && (
          <div className="user-chip">
            <div className="user-chip-top">
              <span className="user-chip-name">{auth.user.name}</span>
              <span className="user-chip-role">
                {auth.role ? auth.role.name : "no role"}
              </span>
            </div>
            <button className="user-logout" type="button" onClick={onLogout}>
              Log out
            </button>
          </div>
        )}
      </nav>

      <div
        className={"nav-scrim" + (open ? " show" : "")}
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      <main>
        <Suspense fallback={<p className="empty-state">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>

      <footer>
        <p>
          &copy; {new Date().getFullYear()} MinaEmad. All rights reserved.
        </p>
      </footer>

      <Pet />
      <Toaster />
      <ConfirmHost />
    </>
  );
}
