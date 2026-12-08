import { useEffect, useState } from "react";
import { can, currentUser } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import { toast } from "../lib/toast.js";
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
import { Button, PageHeader, Tabs } from "../components/ui/index.js";
import "../styles/points.css";

export default function Points() {
  useAuth();
  const attendance = useClasses();
  const { scores } = usePoints();

  const [tab, setTab] = useState("roster");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [analysisGroupId, setAnalysisGroupId] = useState("all");
  const [scoresLoading, setScoresLoading] = useState(true);
  const [scoresError, setScoresError] = useState(false);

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

  function loadScores() {
    setScoresLoading(true);
    setScoresError(false);
    return fetchScores({
      groups: attendance.groups,
      activeGroup: attendance.activeGroup,
    })
      .catch(() => setScoresError(true))
      .finally(() => setScoresLoading(false));
  }

  useEffect(() => {
    if (attendance.hydrated) {
      loadScores();
    }
  }, [attendance.hydrated]);

  useEffect(() => {
    if (!awardable && students.length) {
      toast("You can view points, but your role cannot change them.");
    }
  }, [awardable, students.length]);

  useEffect(() => {
    function onStorage(event) {
      if (event.key === "mina.points" || event.key === "mina.points.meta") {
        fetchScores({
          groups: attendance.groups,
          activeGroup: attendance.activeGroup,
        }).catch(() => {});
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [attendance.groups, attendance.activeGroup]);

  function onRefresh() {
    loadScores();
    toast("Class roster refreshed.");
  }

  function onAdjust(student, delta) {
    if (!group) return;
    if (!awardable) {
      toast("Your role does not have permission to change points.");
      return;
    }
    const current = scoreFor(scores, group.id, student.id);
    const next = Math.max(0, current + delta);
    if (next === current) return;

    const user = currentUser();
    const username = user ? user.name : null;
    if (!setScore(group.id, student.id, next, username)) {
      toast("Could not save points in this browser.");
      return;
    }

    log("points.set", {
      student: student.name,
      class: group.name,
      from: current,
      to: next,
    });
    toast(`${student.name} now has ${next} point${next === 1 ? "" : "s"}.`);
    persistScore(group.id, student.id, student.name, username).then((ok) => {
      if (!ok)
        toast(
          "Saved in this browser only — the database could not be reached.",
        );
    });
  }

  return (
    <section className="points-page">
      <PageHeader
        title="Points"
        subtitle="Every student in the selected class appears here. Reward good work or make an adjustment with one click — attendance dates do not affect the roster."
      />

      {scoresError && (
        <div className="ui-error" role="alert">
          <span>Could not load points from the server.</span>
          <Button variant="ghost" onClick={loadScores}>
            Retry
          </Button>
        </div>
      )}

      <Tabs
        ariaLabel="Points views"
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "roster", label: "Points" },
          { key: "analysis", label: "Analysis" },
        ]}
      />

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
          loading={scoresLoading || !attendance.hydrated}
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
    </section>
  );
}
