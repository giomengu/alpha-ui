import { useEffect, useRef, useState } from "react";
import { SegmentedButton, SegmentedControl } from "../components/generalStyles";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const SplitPanel = ({
  left,
  right,
  leftLabel = "Details",
  rightLabel = "Logic",
  defaultSplit = 45,
  minSplit = 25,
  maxSplit = 75,
  narrowAt = 860,
  useTabsOnNarrow = true,
  // "horizontal" (default, unchanged): left/right side by side, drag divider resizes width.
  // "vertical": left/right stack top/bottom instead (still called left/right - "left" is top,
  // "right" is bottom - so callers don't need two different prop names depending on orientation),
  // drag divider resizes height. The narrow/tabs fallback checks the container's own cross-axis
  // size either way (width for horizontal, height for vertical) since that's the dimension that
  // actually gets cramped.
  orientation = "horizontal"
}) => {
  const isVertical = orientation === "vertical";
  const containerRef = useRef(null);
  const [split, setSplit] = useState(defaultSplit);
  const [isNarrow, setIsNarrow] = useState(false);
  const [activeTab, setActiveTab] = useState("left");

  useEffect(() => {
    const update = () => {
      const size = isVertical
        ? (containerRef.current?.offsetHeight || window.innerHeight)
        : (containerRef.current?.offsetWidth || window.innerWidth);
      setIsNarrow(size <= narrowAt);
    };
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (containerRef.current) observer?.observe(containerRef.current);
    window.addEventListener("resize", update);
    return () => { observer?.disconnect(); window.removeEventListener("resize", update); };
  }, [narrowAt, isVertical]);

  const startDrag = (event) => {
    if (!containerRef.current) return;
    const startPos = isVertical ? event.clientY : event.clientX;
    const bounds = containerRef.current.getBoundingClientRect();
    const boundsSize = isVertical ? bounds.height : bounds.width;
    if (boundsSize <= 0) return;
    const startSplit = split;

    const handleMove = (moveEvent) => {
      const pos = isVertical ? moveEvent.clientY : moveEvent.clientX;
      const percentDelta = ((pos - startPos) / boundsSize) * 100;
      setSplit(clamp(startSplit + percentDelta, minSplit, maxSplit));
    };

    const handleUp = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const showTabs = useTabsOnNarrow && isNarrow;

  return (
    <div ref={containerRef} style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1, minHeight: 0, minWidth: 0 }}>
      {showTabs && (
        <SegmentedControl>
          <SegmentedButton type="button" $active={activeTab === "left"} onClick={() => setActiveTab("left")}>
            {leftLabel}
          </SegmentedButton>
          <SegmentedButton type="button" $active={activeTab === "right"} onClick={() => setActiveTab("right")}>
            {rightLabel}
          </SegmentedButton>
        </SegmentedControl>
      )}
      <div style={{ display: "flex", flexDirection: isVertical ? "column" : "row", flex: 1, minHeight: 0, minWidth: 0, gap: 12 }}>
        {(!showTabs || activeTab === "left") && (
          <div
            style={{
              // flexBasis controls width in a row container, height in a column one - no
              // orientation branch needed, the flex container's own flexDirection handles it.
              flexBasis: showTabs ? "100%" : `${split}%`,
              flexGrow: showTabs ? 1 : 0,
              flexShrink: 0,
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: 12
            }}
          >
            {left}
          </div>
        )}
        {!showTabs && (
          <div
            onMouseDown={startDrag}
            role="separator"
            aria-orientation={isVertical ? "horizontal" : "vertical"}
            style={isVertical
              ? { height: 6, cursor: "row-resize", borderRadius: 999, background: "var(--color-panel-strong)", alignSelf: "stretch" }
              : { width: 6, cursor: "col-resize", borderRadius: 999, background: "var(--color-panel-strong)", alignSelf: "stretch" }}
          />
        )}
        {(!showTabs || activeTab === "right") && (
          <div
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              overflowY: "auto"
            }}
          >
            {right}
          </div>
        )}
      </div>
    </div>
  );
};

export default SplitPanel;
