import { useEffect, useRef, useState } from "react";
import { can } from "../lib/auth.js";
import useAuth from "../hooks/useAuth.js";
import AppearanceSection from "../components/settings/AppearanceSection.jsx";
import ClassesSection from "../components/settings/ClassesSection.jsx";
import RolesSection from "../components/settings/RolesSection.jsx";
import UsersSection from "../components/settings/UsersSection.jsx";
import "../../legacy/attendance.css";
import "../styles/settings.css";

export default function Settings() {
  useAuth();
  const [status, setStatus] = useState("");
  const timer = useRef(null);

  function flash(message) {
    setStatus(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(""), 2500);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <section className="settings">
      <h1>Settings</h1>

      {can("manageRoles") && <RolesSection flash={flash} />}
      {can("manageUsers") && <UsersSection flash={flash} />}
      {can("manageClasses") && <ClassesSection flash={flash} />}
      {can("changeAppearance") && <AppearanceSection flash={flash} />}

      <p className="status" role="status">
        {status}
      </p>
    </section>
  );
}
