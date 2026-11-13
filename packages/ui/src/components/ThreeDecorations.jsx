import React, { useMemo } from "react";
import * as THREE from "three";
import { Line, Text, Billboard } from "@react-three/drei";

// Reusable react-three-fiber "decoration" primitives - overlay geometry that isn't the actual
// mesh/part being viewed (axes, bounding volumes, point markers, face labels). Pulled out as a
// shared library (alongside ThreeViewport/ThreeModel) so every 3D tab in the app can standardize
// on the same look instead of each hand-rolling its own wireframes and unlabeled markers.
//
// Deliberately plain three.js (y-up) coordinate space throughout - callers in a z-up domain
// (Mesh Studio's OpenFOAM/gmsh convention) are responsible for their own conversion before
// passing center/position/quaternion props here, the same way ThreeModel.jsx's adjustUpAxis only
// ever operates on geometry it loads itself. Keeping that conversion out of this file is what
// makes it reusable by a future y-up-native caller without carrying an unrelated convention.

const clampNumber = (value, min, max) => Math.min(max, Math.max(min, value));

// A box's 12 edges as a flat, already-paired point list ([p0,p1, p2,p3, ...]) - exactly what
// drei's <Line segments> wants (renders each consecutive pair as one disconnected segment via
// LineSegments2, a single draw call for the whole outline instead of one <Line> per edge).
const boxEdgePoints = (size) => {
  const box = new THREE.BoxGeometry(size[0], size[1], size[2]);
  const edges = new THREE.EdgesGeometry(box);
  box.dispose();
  const pos = edges.attributes.position;
  const points = [];
  for (let i = 0; i < pos.count; i += 1) points.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  edges.dispose();
  return points;
};

const cylinderEdgePoints = (radius, length, radialSegments = 32) => {
  const cyl = new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1, true);
  const edges = new THREE.EdgesGeometry(cyl, 20);
  cyl.dispose();
  const pos = edges.attributes.position;
  const points = [];
  for (let i = 0; i < pos.count; i += 1) points.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  edges.dispose();
  return points;
};

// A semi-transparent solid volume with a thick (real, screen-space pixel-width) edge outline and
// an optional floating label - replaces the old plain-wireframe box/cylinder used for domain and
// refinement-region previews. WebGL's `wireframe` material renders lines at a flat 1px regardless
// of any `linewidth` set on it; drei's <Line> (LineSegments2/LineMaterial under the hood) is the
// only way to get a real, visibly-thicker outline.
// edgeColor/edgeWidth default to the fill color/a thin width when not given, but a caller
// wanting a "selected" cue should pass them explicitly distinct from `color` - the fill stays the
// object's own identity color (a region's or refinement's assigned color) while ONLY the edge
// changes on selection (thicker + a highlight color), rather than the old behavior of swapping the
// entire box to a fixed orange, which read as "which one is even selected?" once several
// same-colored boxes were on screen (see MeshStudioTab's DomainWireframe/RefinementWireframe).
const LabeledVolume = ({ center = [0, 0, 0], quaternion, edgePoints, geometryArgs, geometryType = "box", color = "#38bdf8", opacity = 0.16, edgeColor, edgeWidth = 2, label, labelOffset = [0, 0, 0], labelSize }) => {
  return (
    <group position={center} quaternion={quaternion} renderOrder={1000}>
      <mesh renderOrder={1000}>
        {geometryType === "cylinder"
          ? <cylinderGeometry args={geometryArgs} />
          : <boxGeometry args={geometryArgs} />}
        <meshStandardMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Line points={edgePoints} segments color={edgeColor || color} lineWidth={edgeWidth} transparent opacity={0.95} depthTest={false} renderOrder={1001} />
      {label && (
        <Billboard position={labelOffset} renderOrder={1002}>
          <Text fontSize={labelSize} color={edgeColor || color} anchorX="center" anchorY="bottom" outlineWidth={labelSize * 0.08} outlineColor="#0b1220" depthOffset={-1000} renderOrder={1002}>
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};

export const LabeledBox = ({ center = [0, 0, 0], size = [1, 1, 1], color = "#38bdf8", opacity = 0.16, edgeColor, edgeWidth = 2, label }) => {
  const edgePoints = useMemo(() => boxEdgePoints(size), [size[0], size[1], size[2]]);
  const labelSize = clampNumber(Math.min(size[0], size[2]) * 0.06, 0.05, 0.4);
  return (
    <LabeledVolume
      center={center} geometryType="box" geometryArgs={size} edgePoints={edgePoints}
      color={color} opacity={opacity} edgeColor={edgeColor} edgeWidth={edgeWidth} label={label}
      labelOffset={[0, size[1] / 2 + labelSize * 1.4, 0]} labelSize={labelSize}
    />
  );
};

export const LabeledCylinder = ({ center = [0, 0, 0], quaternion, radius = 0.5, length = 1, color = "#38bdf8", opacity = 0.16, edgeColor, edgeWidth = 2, label }) => {
  const edgePoints = useMemo(() => cylinderEdgePoints(radius, length), [radius, length]);
  const labelSize = clampNumber(radius * 0.3, 0.05, 0.4);
  return (
    <LabeledVolume
      center={center} quaternion={quaternion} geometryType="cylinder" geometryArgs={[radius, radius, length, 32, 1, true]}
      edgePoints={edgePoints} color={color} opacity={opacity} edgeColor={edgeColor} edgeWidth={edgeWidth} label={label}
      labelOffset={[0, length / 2 + labelSize * 1.4, 0]} labelSize={labelSize}
    />
  );
};

// A point marker sized relative to the scene it's placed in (pass the domain's own bounding
// diagonal or similar as `sceneScale`) instead of a hardcoded absolute radius - a fixed 0.06m
// sphere reads as a huge, unexplained ball on a small (sub-meter chord) case and a near-invisible
// speck on a large one. Always labeled - an unlabeled marker is indistinguishable from visual
// noise, which was the actual user complaint this replaces (see MeshStudioTab's InsidePointMarker).
export const LabeledPoint = ({ position = [0, 0, 0], sceneScale = 1, color = "#ef4444", label }) => {
  const radius = clampNumber(sceneScale * 0.012, 0.015, 0.25);
  const labelSize = clampNumber(radius * 1.8, 0.04, 0.3);
  return (
    <group position={position} renderOrder={1000}>
      <mesh renderOrder={1000}>
        <sphereGeometry args={[radius, 16, 12]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} />
      </mesh>
      {label && (
        <Billboard position={[0, radius + labelSize * 1.3, 0]} renderOrder={1002}>
          <Text fontSize={labelSize} color={color} anchorX="center" anchorY="bottom" outlineWidth={labelSize * 0.08} outlineColor="#0b1220" depthOffset={-1000} renderOrder={1002}>
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};

// A camera-facing text label at a fixed 3D point - no marker geometry of its own. Used for domain
// boundary-face names (Phase 2) and anywhere else a plain "what is this" callout is needed.
export const FaceLabel = ({ position = [0, 0, 0], text, color = "#e2e8f0", fontSize = 0.12, background = "#0b1220" }) => {
  if (!text) return null;
  return (
    <Billboard position={position} renderOrder={1002}>
      <Text fontSize={fontSize} color={color} anchorX="center" anchorY="middle" outlineWidth={fontSize * 0.1} outlineColor={background} depthOffset={-1000} renderOrder={1002}>
        {text}
      </Text>
    </Billboard>
  );
};

const AXIS_DEFS_Y_UP = [
  { dir: [1, 0, 0], color: "#ef4444", label: "X" },
  { dir: [0, 1, 0], color: "#22c55e", label: "Y" },
  { dir: [0, 0, 1], color: "#3b82f6", label: "Z" },
];
// MeshStudio/OpenFOAM uses Z-up, while loaded geometry is rendered in Three.js Y-up space:
// OpenFOAM X -> Three X, OpenFOAM Y -> Three -Z, OpenFOAM Z -> Three Y.
const AXIS_DEFS_Z_UP = [
  { dir: [1, 0, 0], color: "#ef4444", label: "X" },
  { dir: [0, 0, -1], color: "#22c55e", label: "Y" },
  { dir: [0, 1, 0], color: "#3b82f6", label: "Z" },
];

const AxisArrow = ({ dir, color, label, size }) => {
  const shaftFraction = 0.82;
  const tipLength = size * (1 - shaftFraction);
  const shaftEnd = useMemo(() => dir.map((d) => d * size * shaftFraction), [dir, size]);
  const tipQuaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2])),
    [dir]
  );
  const tipPosition = dir.map((d) => d * (size * shaftFraction + tipLength / 2));
  const labelPosition = dir.map((d) => d * (size + tipLength * 0.6));
  const labelSize = clampNumber(size * 0.16, 0.08, 0.5);
  return (
    <group renderOrder={1000}>
      <Line points={[[0, 0, 0], shaftEnd]} color={color} lineWidth={2.5} depthTest={false} renderOrder={1001} />
      <mesh position={tipPosition} quaternion={tipQuaternion} renderOrder={1001}>
        <coneGeometry args={[size * 0.05, tipLength, 12]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} />
      </mesh>
      <Billboard position={labelPosition} renderOrder={1002}>
        <Text fontSize={labelSize} color={color} anchorX="center" anchorY="middle" outlineWidth={labelSize * 0.1} outlineColor="#0b1220" depthOffset={-1000} renderOrder={1002}>
          {label}
        </Text>
      </Billboard>
    </group>
  );
};

// Replaces a bare three.js <axesHelper> (three unlabeled, arrowless colored line segments - no
// way to tell direction or which axis is which without already knowing the convention) with a
// real arrow-and-label triad, X/Y/Z colored red/green/blue matching three.js's own convention.
export const AxisTriad = ({ size = 1.5, coordinateSystem = "yUp" }) => (
  <group>
    {(coordinateSystem === "zUp" ? AXIS_DEFS_Z_UP : AXIS_DEFS_Y_UP).map((axis) => (
      <AxisArrow key={axis.label} dir={axis.dir} color={axis.color} label={axis.label} size={size} />
    ))}
  </group>
);
