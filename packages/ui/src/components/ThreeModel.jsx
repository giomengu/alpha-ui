import React, { useEffect, useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader";
import { ThreeMFLoader } from "three/examples/jsm/loaders/3MFLoader";
import * as THREE from "three";

const buildProjectFileUrl = (projectName, filePath = "") => {
  const encodedSegments = filePath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `/api/files/${encodeURIComponent(projectName)}/${encodedSegments}`;
};

const adjustUpAxis = (geometry, fromAxis = "z", toAxis = "y") => {
  const matrix = new THREE.Matrix4();
  if (fromAxis === "z" && toAxis === "y") {
    matrix.makeRotationX(-Math.PI / 2);
  }
  geometry.applyMatrix4(matrix);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
};

const applyFaceColors = (geometry, highlightFaces = [], baseColor, highlightColor) => {
  if (!geometry?.isBufferGeometry) return geometry;
  // The normal display path has no per-face highlighting. Avoid cloning the entire
  // BufferGeometry in that case; on large imported hulls this otherwise duplicates
  // millions of vertices in CPU memory and forces a second GPU upload.
  if (!highlightFaces.length) return geometry;
  const cloned = geometry.clone();
  const position = cloned.attributes.position;
  const count = position.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = baseColor.r;
    colors[i * 3 + 1] = baseColor.g;
    colors[i * 3 + 2] = baseColor.b;
  }

  const index = cloned.index;
  const applyColorToVertex = (vertexIndex) => {
    const offset = vertexIndex * 3;
    colors[offset] = highlightColor.r;
    colors[offset + 1] = highlightColor.g;
    colors[offset + 2] = highlightColor.b;
  };

  highlightFaces.forEach((faceIdx) => {
    const tri = faceIdx * 3;
    if (index) {
      const a = index.getX(tri);
      const b = index.getX(tri + 1);
      const c = index.getX(tri + 2);
      applyColorToVertex(a);
      applyColorToVertex(b);
      applyColorToVertex(c);
    } else {
      applyColorToVertex(tri);
      applyColorToVertex(tri + 1);
      applyColorToVertex(tri + 2);
    }
  });

  cloned.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return cloned;
};

// Cross-mount cache for already-fetched+parsed STL/3MF geometry, so switching regions/tabs and
// coming back doesn't re-fetch and re-parse identical content (previously happened on every
// mount, even for content that hadn't changed - see the Mesh Studio preview-performance plan).
// Keyed on `cacheKey` (caller-supplied, e.g. "path:contentHash" when the caller can tell content
// apart from path) rather than the fetch URL alone, so callers whose files can change without a
// path change (Mesh Studio's preview STLs, always named `<part>.stl`) can still invalidate
// correctly; callers that don't pass cacheKey get no caching (unchanged prior behavior). Caches
// the raw ArrayBuffer, not the parsed BufferGeometry - each mount still creates and disposes its
// own geometry normally, so multiple simultaneously-mounted ThreeModels never share (and can't
// double-dispose) a live three.js resource; only the network fetch is skipped on a cache hit.
const MODEL_CACHE_LIMIT = 40;
const modelBufferCache = new Map();
const cacheModelBuffer = (key, buffer) => {
  if (!key) return;
  modelBufferCache.delete(key);
  modelBufferCache.set(key, buffer);
  while (modelBufferCache.size > MODEL_CACHE_LIMIT) {
    const oldestKey = modelBufferCache.keys().next().value;
    modelBufferCache.delete(oldestKey);
  }
};

const disposeObject3D = (object) => {
  if (!object) return;
  if (object.isBufferGeometry) {
    object.dispose();
    return;
  }
  if (typeof object.traverse === "function") {
    object.traverse((child) => {
      child.geometry?.dispose?.();
      if (Array.isArray(child.material)) {
        child.material.forEach((material) => material?.dispose?.());
      } else {
        child.material?.dispose?.();
      }
    });
  }
};

const ThreeModel = ({
  filePath,
  projectName,
  cacheKey = null,
  allowPicking = false,
  highlightFaces = [],
  onFacePick,
  onFaceHover,
  baseColor = "#8c99a6",
  highlightColor = "#f18d32",
  scale = 1,
  showEdges = false,
  edgeColor = "#1f2937",
  edgeThreshold = 1,
  edgeSegments = null,
  edgeSegmentsColor = "#2f3a48",
  showSurface = true,
  wireframe = false,
  wireframeColor = "#dbeafe",
  wireframeOpacity = 0.95,
  surfaceOpacity = 1,
  onGeometryLoaded,
}) => {
  const [geometry, setGeometry] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!filePath || !projectName) {
      setError("Missing file information");
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const scopedCacheKey = cacheKey ? JSON.stringify([projectName, filePath, cacheKey]) : null;

    const loadModel = async () => {
      try {
        let loader;
        const extension = filePath.split("/").pop().toLowerCase().split(".").pop();
        if (extension === "stl") {
          loader = new STLLoader();
        } else if (extension === "3mf") {
          loader = new ThreeMFLoader();
        } else {
          throw new Error("Unsupported file format");
        }

        const cached = scopedCacheKey ? modelBufferCache.get(scopedCacheKey) : null;
        let arrayBuffer = cached;
        if (!arrayBuffer) {
          const filepath = buildProjectFileUrl(projectName, filePath);
          const response = await fetch(filepath, { signal: controller.signal });
          if (!response.ok) {
            throw new Error(`Failed to load ${filePath} (${response.status})`);
          }
          arrayBuffer = await response.arrayBuffer();
          if (cancelled) return;
          cacheModelBuffer(scopedCacheKey, arrayBuffer);
        }

        const parsedData = loader.parse(arrayBuffer);
        if (cancelled) { disposeObject3D(parsedData.scene || parsedData); return; }
        if (parsedData instanceof THREE.BufferGeometry) {
          adjustUpAxis(parsedData, "z", "y");
          setGeometry(parsedData);
          onGeometryLoaded?.(parsedData);
        } else if (parsedData.scene) {
          setGeometry(parsedData.scene);
          onGeometryLoaded?.(null);
        } else {
          throw new Error("Unrecognized geometry format");
        }
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err.message || "Failed to load 3D model");
      }
    };

    loadModel();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [projectName, filePath, cacheKey]);

  useEffect(() => () => disposeObject3D(geometry), [geometry]);

  const displayGeometry = useMemo(() => {
    if (!geometry?.isBufferGeometry) return geometry;
    return applyFaceColors(geometry, highlightFaces, new THREE.Color(baseColor), new THREE.Color(highlightColor));
  }, [geometry, highlightFaces, baseColor, highlightColor]);

  useEffect(() => {
    return () => {
      // displayGeometry is a fresh clone from applyFaceColors, except when the
      // loaded model is a Group/scene (3MF), where it's the same reference as
      // `geometry` and already disposed by that effect above.
      if (displayGeometry !== geometry) {
        disposeObject3D(displayGeometry);
      }
    };
  }, [displayGeometry, geometry]);

  const edgeGeometry = useMemo(() => {
    if (!edgeSegments || !Array.isArray(edgeSegments) || edgeSegments.length === 0) return null;
    const positions = new Float32Array(edgeSegments.length * 6);
    const matrix = new THREE.Matrix4();
    matrix.makeRotationX(-Math.PI / 2);
    const v = new THREE.Vector3();
    edgeSegments.forEach((seg, idx) => {
      const offset = idx * 6;
      v.set(seg[0], seg[1], seg[2]).applyMatrix4(matrix);
      positions[offset] = v.x;
      positions[offset + 1] = v.y;
      positions[offset + 2] = v.z;
      v.set(seg[3], seg[4], seg[5]).applyMatrix4(matrix);
      positions[offset + 3] = v.x;
      positions[offset + 4] = v.y;
      positions[offset + 5] = v.z;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, [edgeSegments]);

  useEffect(() => () => edgeGeometry?.dispose(), [edgeGeometry]);

  const outlineGeometry = useMemo(
    () => ((showEdges || wireframe) && displayGeometry?.isBufferGeometry ? new THREE.EdgesGeometry(displayGeometry, edgeThreshold) : null),
    [displayGeometry, edgeThreshold, showEdges, wireframe]
  );

  useEffect(() => () => outlineGeometry?.dispose(), [outlineGeometry]);

  if (error) {
    return (
      <Html center>
        <div style={{ color: "red", background: "white", padding: "10px", borderRadius: "5px" }}>
          {error}
        </div>
      </Html>
    );
  }

  if (!displayGeometry) {
    return (
      <Html center>
        <div style={{ background: "white", padding: "10px", borderRadius: "5px", color: "black" }}>Loading...</div>
      </Html>
    );
  }

  return (
    <group scale={[scale, scale, scale]}>
      {displayGeometry instanceof THREE.BufferGeometry ? (
        <group>
            <mesh
            geometry={displayGeometry}
            visible={showSurface}
            onPointerOver={(event) => { if (allowPicking) event.stopPropagation(); }}
            onClick={(event) => {
              if (!allowPicking || event?.faceIndex == null) return;
              onFacePick?.(event.faceIndex);
            }}
            onPointerMove={(event) => {
              if (!allowPicking || event?.faceIndex == null) return;
              onFaceHover?.(event.faceIndex);
            }}
            onPointerOut={() => { if (allowPicking) onFaceHover?.(null); }}
          >
            <meshStandardMaterial
              // When face colours are active they already contain the base/highlight RGB
              // values. A white material prevents Three.js from multiplying those colours by
              // baseColor and making the selected surface too subtle to see.
              color={highlightFaces.length > 0 ? "#ffffff" : baseColor}
              vertexColors={highlightFaces.length > 0}
              wireframe={wireframe}
              transparent={wireframe || surfaceOpacity < 1}
              opacity={wireframe ? Math.min(0.12, surfaceOpacity) : surfaceOpacity}
            />
          </mesh>
          {showEdges && (
            <lineSegments geometry={outlineGeometry}>
              <lineBasicMaterial color={edgeColor} transparent opacity={0.95} />
            </lineSegments>
          )}
          {wireframe && !showEdges && (
            <lineSegments geometry={outlineGeometry}>
              <lineBasicMaterial color={wireframeColor} transparent opacity={wireframeOpacity} />
            </lineSegments>
          )}
          {edgeGeometry && (
            <lineSegments geometry={edgeGeometry}>
              <lineBasicMaterial color={edgeSegmentsColor} />
            </lineSegments>
          )}
        </group>
      ) : (
        <primitive object={displayGeometry} />
      )}
    </group>
  );
};

export default ThreeModel;
