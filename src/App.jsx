import { Route, Routes } from "react-router-dom";
import { PAGE_PERM } from "./lib/auth.js";
import AuthGate from "./components/AuthGate.jsx";
import Layout from "./components/Layout.jsx";
import RequirePerm from "./components/RequirePerm.jsx";
import Home from "./pages/Home.jsx";
import Attendance from "./pages/Attendance.jsx";
import Points from "./pages/Points.jsx";
import Todo from "./pages/Todo.jsx";
import Logs from "./pages/Logs.jsx";
import Settings from "./pages/Settings.jsx";
import NotFound from "./pages/NotFound.jsx";

const guard = (perm, element) => (
  <RequirePerm perm={perm}>{element}</RequirePerm>
);

export default function App() {
  return (
    <AuthGate>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={guard(PAGE_PERM.home, <Home />)} />
          <Route
            path="attendance"
            element={guard(PAGE_PERM.attendance, <Attendance />)}
          />
          <Route
            path="points"
            element={guard(PAGE_PERM.points, <Points />)}
          />
          <Route path="todo" element={guard(PAGE_PERM.todo, <Todo />)} />
          <Route path="logs" element={guard(PAGE_PERM.logs, <Logs />)} />
          <Route
            path="settings"
            element={guard(PAGE_PERM.settings, <Settings />)}
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthGate>
  );
}
