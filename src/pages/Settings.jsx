import { can } from "../lib/auth.js";
import { toast } from "../lib/toast.js";
import useAuth from "../hooks/useAuth.js";
import AppearanceSection from "../components/settings/AppearanceSection.jsx";
import ClassesSection from "../components/settings/ClassesSection.jsx";
import RolesSection from "../components/settings/RolesSection.jsx";
import UsersSection from "../components/settings/UsersSection.jsx";
import { PageHeader } from "../components/ui/index.js";
import "../styles/attendance.css";
import "../styles/settings.css";

export default function Settings() {
  useAuth();

  return (
    <section className="settings">
      <PageHeader title="Settings" />

      {can("manageRoles") && <RolesSection flash={toast} />}
      {can("manageUsers") && <UsersSection flash={toast} />}
      {can("manageClasses") && <ClassesSection flash={toast} />}
      {can("changeAppearance") && <AppearanceSection flash={toast} />}
    </section>
  );
}
