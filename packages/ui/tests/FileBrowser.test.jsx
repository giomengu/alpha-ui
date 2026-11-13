import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FileBrowser from "../src/components/FileBrowser";

const tree = { name: "root", type: "folder", children: [{ name: "file.txt", type: "file" }] };
describe("FileBrowser expansion", () => {
  it("collapses a default-expanded folder on the first click", () => {
    render(<FileBrowser fileTree={tree} defaultExpanded />);
    expect(screen.getByText("file.txt")).toBeInTheDocument();
    fireEvent.click(screen.getByText("root"));
    expect(screen.queryByText("file.txt")).toBeNull();
    fireEvent.click(screen.getByText("root"));
    expect(screen.getByText("file.txt")).toBeInTheDocument();
  });
  it("expands a collapsed folder on the first click", () => {
    render(<FileBrowser fileTree={tree} />);
    expect(screen.queryByText("file.txt")).toBeNull();
    fireEvent.click(screen.getByText("root"));
    expect(screen.getByText("file.txt")).toBeInTheDocument();
  });
});
