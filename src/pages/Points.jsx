import { useEffect, useRef, useState } from "react";
import { can, currentUser } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import {
  fetchScores,
  persistScore,
  scoreFor,
  setScore,
} from "../lib/points.js";
import useAuth from "../hooks/useAuth.js";
import useClasses from "../hooks/useClasses.js";
import usePoints from "../hooks/usePoints.js";
import RosterTab from "../components/points/RosterTab.jsx";
import AnalysisTab from "../components/points/AnalysisTab.jsx";
import "../styles/points.css";

export default function Points() {
  useAuth();
  const attendance = useClasses();
  const { scores } = usePoints();

  const [tab, setTab] = useState("roster");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [analysisGroupId, setAnalysisGroupId] = useState("all");
  const [status, setStatus] = useState("");
  const statusTimer = useRef(null);

  const awardable = can("markAttendance");
  const groups = attendance.groups;
  const group =
    groups.find((item) => item.id === selectedGroupId) ||
    groups.find((item) => item.id === attendance.activeGroup) ||
    groups[0] ||
    null;
  const students = group ? group.students : [];

  const effectiveAnalysisId =
    analysisGroupId === "all" ||
    groups.some((item) => item.id === analysisGroupId)
      ? analysisGroupId
      : "all";

  function showStatus(message) {
    setStatus(message);
    clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(""), 2400);
  }

  useEffect(() => () => clearTimeout(statusTimer.current), []);

  useEffect(() => {
    if (attendance.hydrated) {
      fetchScores({
        groups: attendance.groups,
        activeGroup: attendance.activeGroup,
      });
    }
  }, [attendance.hydrated]);

  useEffect(() => {
    if (!awardable && students.length) {
      showStatus("You can view points, but your role cannot change them.");
    }
  }, [awardable, students.length]);

  useEffect(() => {
    function onStorage(event) {
      if (event.key === "mina.points" || event.key === "mina.points.meta") {
        fetchScores({
          groups: attendance.groups,
          activeGroup: attendance.activeGroup,
        });
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [attendance.groups, attendance.activeGroup]);

  function onRefresh() {
    fetchScores({
      groups: attendance.groups,
      activeGroup: attendance.activeGroup,
    });
    showStatus("Class roster refreshed.");
  }

  function onAdjust(student, delta) {
    if (!group) return;
    if (!awardable) {
      showStatus("Your role does not have permission to change points.");
      return;
    }
    const current = scoreFor(scores, group.id, student.id);
    const next = Math.max(0, current + delta);
    if (next === current) return;

    const user = currentUser();
    const username = user ? user.name : null;
    if (!setScore(group.id, student.id, next, username)) {
      showStatus("Could not save points in this browser.");
      return;
    }

    log("points.set", {
      student: student.name,
      class: group.name,
      from: current,
      to: next,
    });
    showStatus(`${student.name} now has ${next} point${next === 1 ? "" : "s"}.`);
    persistScore(group.id, student.id, student.name, username).then((ok) => {
      if (!ok)
        showStatus(
          "Saved in this browser only — the database could not be reached.",
        );
    });
  }

  return (
    <section className="points-page">
      <header className="points-hero">
        <div className="points-hero-text">
          <span className="points-eyebrow">Recognition board</span>
          <h1>Points</h1>
          <p className="subtitle">
            Every student in the selected class appears here. Reward good work
            or make an adjustment with one click — attendance dates do not
            affect the roster.
          </p>
        </div>
        <div className="points-hero-mark" aria-hidden="true">
          <span>+</span>
          <small>pts</small>
        </div>
      </header>

      <div className="points-tabs" role="tablist" aria-label="Points views">
        <button
          type="button"
          id="pointsTabRosterBtn"
          className={"points-tab" + (tab === "roster" ? " active" : "")}
          role="tab"
          aria-selected={tab === "roster"}
          aria-controls="pointsTabRoster"
          onClick={() => setTab("roster")}
        >
          Points
        </button>
        <button
          type="button"
          id="pointsTabAnalysisBtn"
          className={"points-tab" + (tab === "analysis" ? " active" : "")}
          role="tab"
          aria-selected={tab === "analysis"}
          aria-controls="pointsTabAnalysis"
          onClick={() => setTab("analysis")}
        >
          Analysis
        </button>
      </div>

      <div
        id="pointsTabRoster"
        role="tabpanel"
        aria-labelledby="pointsTabRosterBtn"
        hidden={tab !== "roster"}
      >
        <RosterTab
          groups={groups}
          group={group}
          scores={scores}
          canAward={awardable}
          onSelectGroup={setSelectedGroupId}
          onRefresh={onRefresh}
          onAdjust={onAdjust}
        />
      </div>

      <div
        id="pointsTabAnalysis"
        role="tabpanel"
        aria-labelledby="pointsTabAnalysisBtn"
        hidden={tab !== "analysis"}
      >
        <AnalysisTab
          groups={groups}
          scores={scores}
          analysisGroupId={effectiveAnalysisId}
          onGroupChange={setAnalysisGroupId}
        />
      </div>

      <p className="points-status" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
