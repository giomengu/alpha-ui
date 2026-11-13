import React, { useState } from "react";
import { FolderPickerModal, StandardButton } from "@alpha/ui";

const tree = {
  name: "case",
  type: "folder",
  children: [
    { name: "constant", type: "folder", children: [{ name: "triSurface", type: "folder", children: [] }] },
    { name: "system", type: "folder", children: [{ name: "controlDict", type: "file" }] },
  ],
};

export default function FolderPickerModalExample() {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(null);
  return (
    <div>
      <StandardButton onClick={() => setOpen(true)}>Move file…</StandardButton> <span>{target ? `Moved to ${target}` : ""}</span>
      {open && <FolderPickerModal fileTree={tree} onClose={() => setOpen(false)} onConfirm={(path) => { setTarget(path); setOpen(false); }} />}
    </div>
  );
}
