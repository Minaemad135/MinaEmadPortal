import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

const PROJECTS = [
  {
    title: "Todo List",
    text: "Task manager with local storage persistence.",
    to: "/todo",
  },
  {
    title: "Attendance Plan",
    text: "Track student attendance by date with custom special days.",
    to: "/attendance",
  },
  {
    title: "Points Board",
    text: "Award points to every student marked present, with live manual controls.",
    to: "/points",
  },
];

export default function Home() {
  const root = useRef(null);

  useEffect(() => {
    const sections = root.current?.querySelectorAll("section") ?? [];
    if (!("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root}>
      <section id="home" className="hero">
        <div className="hero-content">
          <h1>
            Hi, I'm <span className="accent">Mina Emad</span>
          </h1>
          <a href="#projects" className="btn">
            See Projects
          </a>
        </div>
      </section>

      <section id="projects" className="projects">
        <h2>Projects</h2>
        <div className="project-grid">
          {PROJECTS.map((project) => (
            <article className="card" key={project.to}>
              <h3>{project.title}</h3>
              <p>{project.text}</p>
              <Link to={project.to} className="card-link">
                Open project &rarr;
              </Link>
            </article>
          ))}
        </div>
      </section>

      <footer>
        <p>&copy; {new Date().getFullYear()} MinaEmad. All rights reserved.</p>
      </footer>
    </div>
  );
}
