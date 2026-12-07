import { useEffect, useRef, useState } from "react";
import { can } from "../lib/auth.js";
import { log } from "../lib/audit.js";
import { supabase as SB } from "../lib/supabase.js";
import useAuth from "../hooks/useAuth.js";
import "../styles/todo.css";

const LEGACY_KEY = "portfolio.todos";

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function mapRow(r) {
  return {
    id: r.id,
    text: r.text || "",
    done: !!r.done,
    userId: r.user_id,
    createdAt: r.created_at || null,
  };
}

function toRow(todo, userId) {
  return {
    id: todo.id,
    user_id: todo.userId || userId,
    text: todo.text,
    done: !!todo.done,
    created_at: todo.createdAt || new Date().toISOString(),
  };
}

function readLegacyTodos() {
  try {
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY));
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function clearLegacy() {
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch (e) {
    /* ignore */
  }
}

function loadTodos(userId) {
  if (!SB.ready()) return Promise.resolve(readLegacyTodos());

  return SB.get("todos", {
    user_id: "eq." + userId,
    select: "*",
    order: "created_at.desc",
  }).then(
    (rows) => {
      const list = (rows || []).map(mapRow);
      if (list.length) {
        clearLegacy();
        return list;
      }
      const legacy = readLegacyTodos();
      if (!legacy.length) return [];
      const seeded = legacy.map((t) => ({
        id: t.id || uid(),
        text: t.text || "",
        done: !!t.done,
        userId,
        createdAt: new Date().toISOString(),
      }));
      return SB.upsert(
        "todos",
        seeded.map((t) => toRow(t, userId)),
      ).then(
        () => {
          clearLegacy();
          return seeded;
        },
        () => seeded,
      );
    },
    (err) => {
      console.error("[todo] load failed", err);
      return readLegacyTodos();
    },
  );
}

export default function Todo() {
  const auth = useAuth();
  const [todos, setTodos] = useState([]);
  const [filter, setFilter] = useState("all");
  const [text, setText] = useState("");
  const inputRef = useRef(null);

  const userId = auth.user ? auth.user.id : null;
  const canAdd = can("addTodo");
  const canToggle = can("completeTodo");
  const canDelete = can("deleteTodo");

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    loadTodos(userId).then((list) => {
      if (alive) setTodos(Array.isArray(list) ? list : []);
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  function addTodo() {
    if (!canAdd || !userId) return;
    const value = text.trim();
    if (!value) return;
    const todo = {
      id: uid(),
      text: value,
      done: false,
      userId,
      createdAt: new Date().toISOString(),
    };
    setTodos((list) => [todo, ...list]);
    setText("");
    inputRef.current?.focus();
    if (SB.ready()) {
      SB.post("todos", toRow(todo, userId), { minimal: true }).catch((err) => {
        console.error("[todo] add failed", err);
        setTodos((list) => list.filter((t) => t.id !== todo.id));
      });
    }
    log("todo.create", { text: todo.text.slice(0, 120) });
  }

  function toggleTodo(id) {
    if (!canToggle) return;
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;
    const next = !todo.done;
    setTodos((list) =>
      list.map((t) => (t.id === id ? { ...t, done: next } : t)),
    );
    if (SB.ready()) {
      SB.patch("todos", id, { done: next }).catch((err) => {
        console.error("[todo] toggle failed", err);
        setTodos((list) =>
          list.map((t) => (t.id === id ? { ...t, done: !next } : t)),
        );
      });
    }
    log("todo.toggle", { text: todo.text.slice(0, 120), done: next });
  }

  function deleteTodo(id) {
    if (!canDelete) return;
    const todo = todos.find((t) => t.id === id);
    setTodos((list) => list.filter((t) => t.id !== id));
    if (SB.ready()) {
      SB.del("todos", [id]).catch((err) => {
        console.error("[todo] delete failed", err);
        if (todo) setTodos((list) => [todo, ...list]);
      });
    }
    if (todo) log("todo.delete", { text: todo.text.slice(0, 120) });
  }

  function clearCompleted() {
    if (!canDelete) return;
    const done = todos.filter((t) => t.done);
    if (!done.length) return;
    const ids = done.map((t) => t.id);
    setTodos((list) => list.filter((t) => !t.done));
    if (SB.ready()) {
      SB.del("todos", ids).catch((err) =>
        console.error("[todo] clear failed", err),
      );
    }
    log("todo.clearCompleted", { count: ids.length });
  }

  const visible =
    filter === "active"
      ? todos.filter((t) => !t.done)
      : filter === "completed"
        ? todos.filter((t) => t.done)
        : todos;
  const remaining = todos.filter((t) => !t.done).length;

  return (
    <section className="todo-app">
      <h1>Todo List</h1>
      <p className="subtitle">Tasks are saved in your browser (localStorage).</p>

      <form
        className="todo-form"
        hidden={!canAdd}
        onSubmit={(e) => {
          e.preventDefault();
          addTodo();
        }}
      >
        <input
          ref={inputRef}
          type="text"
          placeholder="What needs to be done?"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn">
          Add
        </button>
      </form>

      <div className="todo-toolbar">
        <span className="items-left">
          {remaining} task{remaining === 1 ? "" : "s"} left
        </span>
        <div className="filters">
          {["all", "active", "completed"].map((key) => (
            <button
              key={key}
              type="button"
              className={"filter" + (filter === key ? " active" : "")}
              onClick={() => setFilter(key)}
            >
              {key.charAt(0).toUpperCase() + key.slice(1)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="clear-btn"
          hidden={!canDelete}
          onClick={clearCompleted}
        >
          Clear completed
        </button>
      </div>

      <ul className="todo-list">
        {visible.map((todo) => (
          <li
            key={todo.id}
            className={"todo-item" + (todo.done ? " done" : "")}
          >
            <input
              type="checkbox"
              checked={todo.done}
              hidden={!canToggle}
              onChange={() => toggleTodo(todo.id)}
            />
            <span className="task-text">{todo.text}</span>
            <button
              type="button"
              className="delete-btn"
              aria-label="Delete task"
              hidden={!canDelete}
              onClick={() => deleteTodo(todo.id)}
            >
              &times;
            </button>
          </li>
        ))}
      </ul>

      <p className="empty-state" hidden={visible.length > 0}>
        {todos.length
          ? "No tasks match this filter."
          : "No tasks yet. Add one above."}
      </p>
    </section>
  );
}
