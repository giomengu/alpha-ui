import React, { useState } from "react";
import ThreeViewport from "./ThreeViewport";
import ThreeModel from "./ThreeModel";

const ThreeViewer = ({
  file,
  filePath,
  projectName,
  height = 320,
  allowPicking = false,
  highlightFaces = [],
  onFacePick,
  baseColor = "#8c99a6",
  highlightColor = "#f18d32",
  scale = 1,
  showGrid = true,
  orbitProps,
  canvasProps,
  showControls = false,
  initialShowSurface = true,
  initialWireframe = false,
  initialShowEdges = false,
  initialShowAxes = false,
  axesSize = 1.5,
  edgeThreshold = 1,
}) => {
  const resolvedPath = filePath || file?.path || "";
  const [showSurface, setShowSurface] = useState(initialShowSurface);
  const [wireframe, setWireframe] = useState(initialWireframe);
  const [showEdges, setShowEdges] = useState(initialShowEdges);
  const [showAxes, setShowAxes] = useState(initialShowAxes);

  const buttonStyle = (active) => ({
    border: "1px solid rgba(148, 163, 184, 0.4)",
    background: active ? "rgba(59, 130, 246, 0.28)" : "rgba(15, 23, 42, 0.82)",
    color: active ? "#dbeafe" : "#cbd5e1",
    borderRadius: 4,
    padding: "4px 7px",
    fontSize: 11,
    cursor: "pointer",
  });

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      {showControls && (
        <div style={{ position: "absolute", zIndex: 2, top: 8, left: 8, display: "flex", gap: 5, flexWrap: "wrap" }}>
          <button type="button" title="Show or hide the filled STL surface" style={buttonStyle(showSurface)} onClick={() => setShowSurface((value) => !value)}>Surface</button>
          <button type="button" title="Show STL triangle wireframe" style={buttonStyle(wireframe)} onClick={() => setWireframe((value) => !value)}>Wireframe</button>
          <button type="button" title="Show feature edges only" style={buttonStyle(showEdges)} onClick={() => setShowEdges((value) => !value)}>Edges</button>
          <button type="button" title="Show the origin and X/Y/Z axes" style={buttonStyle(showAxes)} onClick={() => setShowAxes((value) => !value)}>Axes</button>
        </div>
      )}
      <ThreeViewport height="100%" showGrid={showGrid} showAxes={showAxes} axesSize={axesSize} orbitProps={orbitProps} canvasProps={canvasProps}>
        <ThreeModel
          filePath={resolvedPath}
          projectName={projectName}
          allowPicking={allowPicking}
          highlightFaces={highlightFaces}
          onFacePick={onFacePick}
          baseColor={baseColor}
          highlightColor={highlightColor}
          scale={scale}
          showSurface={showSurface}
          wireframe={wireframe}
          showEdges={showEdges}
          edgeThreshold={edgeThreshold}
        />
      </ThreeViewport>
    </div>
  );
};

export default ThreeViewer;
