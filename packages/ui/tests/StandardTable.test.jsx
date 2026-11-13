import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import StandardTable from "../src/components/StandardTable";

describe("StandardTable", () => {
  it("keeps an editable cell focused when its value changes", () => {
    const EditableTable = () => {
      const [value, setValue] = useState("initial");

      return (
        <StandardTable
          compact
          headers={[{ key: "value", label: "Value" }]}
          data={[{ id: "row-1", value }]}
          renderRow={(row, Cell) => (
            <tr key={row.id}>
              <Cell>
                <input
                  aria-label="Editable value"
                  value={row.value}
                  onChange={(event) => setValue(event.target.value)}
                />
              </Cell>
            </tr>
          )}
        />
      );
    };

    render(<EditableTable />);
    const input = screen.getByLabelText("Editable value");
    input.focus();
    fireEvent.change(input, { target: { value: "updated" } });

    expect(screen.getByLabelText("Editable value")).toHaveValue("updated");
    expect(document.activeElement).toBe(input);
  });
});
