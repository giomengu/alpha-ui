import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import FolderPickerModal from "./FolderPickerModal";

const tree = {
  name: "case",
  type: "folder",
  children: [
    { name: "system", type: "folder", children: [{ name: "controlDict", type: "file" }] },
    { name: "README", type: "file" },
  ],
};

describe("FolderPickerModal", () => {
  it("only confirms once a folder is selected, and passes its path", () => {
    const onConfirm = vi.fn();
    render(<FolderPickerModal fileTree={tree} onConfirm={onConfirm} onClose={() => {}} confirmLabel="Move here" />);
    const confirm = screen.getByRole("button", { name: "Move here" });
    expect(confirm).toBeDisabled();
    expect(screen.getByText("No folder selected")).toBeInTheDocument();

    // opening the root folder selects it; picking a file afterwards does not replace a folder selection
    fireEvent.click(screen.getByText("case"));
    expect(confirm).not.toBeDisabled();
    fireEvent.click(screen.getByText("README"));
    expect(screen.queryByText(/README$/, { selector: "div" })).toBeNull();

    fireEvent.click(screen.getByText("system"));
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][0]).toMatch(/system$/);
  });

  it("cancels through onClose", () => {
    const onClose = vi.fn();
    render(<FolderPickerModal fileTree={tree} onConfirm={() => {}} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
