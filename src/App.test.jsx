import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", async () => {
  const { getSupabaseMock } = await import("./test/supabaseMock.js");
  const mock = getSupabaseMock();
  return { createClient: () => mock.client };
});

import App from "./App.jsx";
import { ALL_PERMS } from "./lib/auth.js";
import { getSupabaseMock } from "./test/supabaseMock.js";
import { createMockFetch } from "./test/fetchMock.js";

function renderApp() {
  return render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
}

async function signIn() {
  const nameInput = await screen.findByPlaceholderText("e.g. mina_emad");
  fireEvent.change(nameInput, { target: { value: "mina" } });
  fireEvent.change(screen.getByPlaceholderText("••••••"), {
    target: { value: "test1234" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("App", () => {
  it("signs in, navigates pages and manages tasks", async () => {
    const auth = getSupabaseMock();
    auth.db.roles[0].perms = Object.fromEntries(
      ALL_PERMS.map((key) => [key, true]),
    );
    const rest = createMockFetch();

    renderApp();
    await signIn();
    expect(await screen.findByText(/Hi, I'm/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Todo" }));
    expect(
      await screen.findByRole("heading", { name: "Todo List" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("hello")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("What needs to be done?"), {
      target: { value: "new task" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("new task")).toBeInTheDocument();
    expect(rest.db.todos.some((todo) => todo.text === "new task")).toBe(true);

    fireEvent.click(screen.getByRole("link", { name: "Points" }));
    expect(
      await screen.findByRole("heading", { name: "Points" }),
    ).toBeInTheDocument();
    expect((await screen.findAllByText("Ali")).length).toBeGreaterThan(0);
  });
});
