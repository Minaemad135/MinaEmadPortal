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

async function signIn() {
  const nameInput = await screen.findByPlaceholderText("e.g. mina_emad");
  fireEvent.change(nameInput, { target: { value: "mina" } });
  fireEvent.change(screen.getByPlaceholderText("••••••"), {
    target: { value: "test1234" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("App recovery flow", () => {
  it("explains that an admin already exists and lets a roleless account sign out", async () => {
    const mock = getSupabaseMock();
    mock.db.roles[0].perms = Object.fromEntries(
      ALL_PERMS.map((key) => [key, true]),
    );
    mock.db.profiles[0].role_id = null;
    mock.db.profiles.push({
      id: "u2",
      username: "boss",
      role_id: "r1",
      first_name: null,
      last_name: null,
      phone: null,
    });
    createMockFetch();

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    await signIn();

    expect(
      await screen.findByRole("heading", { name: "No role assigned" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Signed in as/).textContent).toContain("mina");

    fireEvent.click(
      screen.getByRole("button", { name: "Restore admin access" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Admin already exists" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Restore admin access" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      await screen.findByPlaceholderText("e.g. mina_emad"),
    ).toBeInTheDocument();
  });
});
