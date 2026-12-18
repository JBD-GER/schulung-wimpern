import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Sorting } from "@/components/practice/sorting";

const cards = ["Lenas neue Telefonnummer", "Der übliche Ablauf beim Auffüllen"];
const bins = ["Am Empfang", "Unter vier Augen"] as const;

function Exercise() {
  const [value, change] = useState<number[]>([]);
  return (
    <fieldset>
      <Sorting
        cards={cards}
        bins={bins}
        value={value}
        change={change}
        variant="client"
      />
      <output>{JSON.stringify(value)}</output>
    </fieldset>
  );
}

describe("Karten sortieren", () => {
  afterEach(cleanup);

  it("ordnet der Reihe nach per Tastatur oder Tipp zu und macht den letzten Zug rückgängig", () => {
    render(<Exercise />);
    const undo = screen.getByRole("button", { name: "Zurücknehmen" });
    const left = screen.getByRole("button", { name: bins[0] });
    expect(undo).toBeDisabled();
    fireEvent.keyDown(left, { key: "ArrowRight" });
    expect(screen.getByText("[1]")).toBeInTheDocument();
    fireEvent.keyDown(left, { key: "ArrowRight", repeat: true });
    expect(screen.getByText("[1]")).toBeInTheDocument();
    fireEvent.click(left);
    expect(screen.getByText("[1,0]")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Deine Zuordnung" })).toBeVisible();
    fireEvent.click(undo);
    expect(screen.getByText("[1]")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: bins[1] }));
    expect(screen.getByText("[1,1]")).toBeInTheDocument();
  });

  it("unterscheidet Wischen, Scrollen, Abbruch und kurze Berührung", () => {
    render(<Exercise />);
    const deck = screen.getByRole("group", { name: "Kartenstapel" });
    deck.setPointerCapture = vi.fn();
    const start = {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: 100,
      clientY: 100,
    };
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerUp(deck, { ...start, clientX: 110 });
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerMove(deck, { ...start, clientY: 180 });
    fireEvent.pointerUp(deck, { ...start, clientX: 180 });
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerCancel(deck, start);
    fireEvent.pointerUp(deck, { ...start, clientX: 180 });
    expect(screen.getByText("[]")).toBeInTheDocument();
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerMove(deck, { ...start, clientX: 10 });
    fireEvent.pointerUp(deck, { ...start, clientX: 10 });
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerUp(deck, { ...start, clientX: 190 });
    expect(screen.getByText("[0,1]")).toBeInTheDocument();
  });

  it("respektiert die Sperre des umgebenden Formulars auch für Gesten", () => {
    const change = vi.fn();
    render(
      <fieldset disabled>
        <Sorting
          cards={cards}
          bins={bins}
          value={[]}
          change={change}
          variant="product"
        />
      </fieldset>,
    );
    const left = screen.getByRole("button", { name: bins[0] });
    expect(left).toBeDisabled();
    fireEvent.keyDown(left, { key: "ArrowLeft" });
    const deck = screen.getByRole("group", { name: "Kartenstapel" });
    const start = {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: 100,
      clientY: 100,
    };
    fireEvent.pointerDown(deck, start);
    fireEvent.pointerUp(deck, { ...start, clientX: 180 });
    expect(change).not.toHaveBeenCalled();
  });
});
