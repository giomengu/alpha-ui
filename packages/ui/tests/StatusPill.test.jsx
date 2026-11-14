import { describe, it, expect } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { StatusPill } from "../src/index";

describe("StatusPill", () => {
  it("colours by tone, and keeps the older $status form", () => {
    render(
      <>
        <StatusPill $tone="danger">failed</StatusPill>
        <StatusPill $status="Running">running</StatusPill>
        <StatusPill>idle</StatusPill>
      </>
    );
    expect(getComputedStyle(screen.getByText("failed")).color).toBe("var(--color-danger)");
    expect(getComputedStyle(screen.getByText("running")).color).toBe("var(--color-success)");
    expect(getComputedStyle(screen.getByText("idle")).color).toBe("var(--color-text-muted)");
  });
});
