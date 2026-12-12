import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Pet from "./Pet.jsx";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Pet", () => {
  it("renders, greets, reacts and walks with the keyboard", async () => {
    const { container } = render(<Pet />);
    const pet = container.querySelector("#pet");

    expect(pet).toBeInTheDocument();
    expect(container.querySelector(".pet-sprite")).toBeInTheDocument();

    const bubble = container.querySelector(".pet-bubble");
    expect(bubble).toBeInTheDocument();
    expect(bubble.textContent.length).toBeGreaterThan(0);

    fireEvent.click(pet);
    expect(pet.dataset.state).toBe("happy");
    expect(document.activeElement).toBe(pet);

    const startX = parseFloat(pet.style.left);
    fireEvent.keyDown(pet, { key: "ArrowRight" });
    await act(async () => {
      await wait(90);
    });
    fireEvent.keyUp(pet, { key: "ArrowRight" });
    expect(parseFloat(pet.style.left)).toBeGreaterThan(startX);
    expect(pet.dataset.state).toBe("walk");

    fireEvent.keyDown(pet, { key: " " });
    expect(pet.dataset.state).toBe("jump");

    await act(async () => {
      await wait(3000);
    });
    expect(pet.dataset.state).toBe("idle");
  });

  it("crawls when ArrowDown is held and returns to walk on release", async () => {
    const { container } = render(<Pet />);
    const pet = container.querySelector("#pet");

    fireEvent.keyDown(pet, { key: "ArrowDown" });
    fireEvent.keyDown(pet, { key: "ArrowRight" });
    await act(async () => {
      await wait(100);
    });
    expect(pet.dataset.state).toBe("crawl");

    const crawlX = parseFloat(pet.style.left);
    fireEvent.keyUp(pet, { key: "ArrowRight" });
    await act(async () => {
      await wait(100);
    });
    expect(pet.dataset.state).toBe("crawl");
    expect(parseFloat(pet.style.left)).toBe(crawlX);

    fireEvent.keyUp(pet, { key: "ArrowDown" });
    await act(async () => {
      await wait(100);
    });
    expect(pet.dataset.state).not.toBe("crawl");
  });

  it("jumps and lands back to idle", async () => {
    const { container } = render(<Pet />);
    const pet = container.querySelector("#pet");

    fireEvent.keyDown(pet, { key: " " });
    expect(pet.dataset.state).toBe("jump");
    expect(pet.dataset.state).not.toBe("idle");

    await act(async () => {
      await wait(3000);
    });
    expect(pet.dataset.state).toBe("idle");
  });
});
