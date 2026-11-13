import React, { useState } from "react";
import styled from "styled-components";
import {
  FaFolder,
  FaFolderOpen,
  FaFile,
  FaChevronRight,
  FaChevronDown,
} from "react-icons/fa";

const BrowserContainer = styled.div`
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  user-select: none;
`;

const TreeItem = styled.div`
  padding: 4px 8px;
  cursor: ${(props) => (props.$disabled ? "default" : "pointer")};
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: ${(props) => props.$depth * 16}px;
  border-radius: 4px;
  min-width: 0;
  opacity: ${(props) => (props.$disabled ? 0.4 : 1)};

  &:hover {
    background: ${(props) => (props.$disabled ? "transparent" : "var(--color-panel-strong)")};
  }

  ${(props) =>
    props.$selected &&
    `
    background: rgba(47, 124, 246, 0.18);
    color: var(--color-text);
  `}

  ${(props) =>
    props.$primary &&
    `
    background: rgba(47, 124, 246, 0.35);
    color: #fff;
  `}
`;

const ItemName = styled.span`
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/**
 * File/folder tree browser with multi-select support.
 *
 * Props:
 *   fileTree        - tree node { name, type, children }
 *   onFileSelect    - (path, event?) => void  — called on file click without modifier
 *   onSelectItem    - (path, type, event?) => void — called on any click
 *   onContextMenu   - (path, type, event) => void
 *   selectedPaths   - string[]  — all highlighted paths
 *   primaryPath     - string | null — the "focused" path (stronger highlight)
 *   foldersOnly     - bool — if true, files are shown dimmed and not selectable
 *   defaultExpanded - bool — if true, all folders start expanded
 */
const FileBrowser = ({
  fileTree,
  onFileSelect,
  onSelectItem,
  onContextMenu,
  selectedPath,
  selectedPaths = [],
  primaryPath = null,
  foldersOnly = false,
  defaultExpanded = false,
  onFolderExpand,
  folderLoadingPaths = new Set(),
}) => {
  const [expandedFolders, setExpandedFolders] = useState({});

  const toggleFolder = (path) => {
    setExpandedFolders((prev) => ({ ...prev, [path]: !(prev[path] ?? defaultExpanded) }));
  };

  const isExpanded = (path) =>
    defaultExpanded ? expandedFolders[path] !== false : !!expandedFolders[path];

  const isPrimary = (path) => path === primaryPath;
  const isSelected = (path) =>
    !isPrimary(path) && (selectedPaths.includes(path) || path === selectedPath);

  const renderTreeItem = (node, path = "", depth = 0) => {
    const currentPath = path ? `${path}/${node.name}` : node.name;
    const isFolder = node.type === "folder";
    const expanded = isExpanded(currentPath);
    const folderLoading = isFolder && folderLoadingPaths.has(currentPath);
    const disabled = foldersOnly && !isFolder;

    return (
      <React.Fragment key={currentPath}>
        <TreeItem
          $depth={depth}
          $selected={isSelected(currentPath)}
          $primary={isPrimary(currentPath)}
          $disabled={disabled}
          onClick={(event) => {
            if (disabled) return;
            if (isFolder) {
              if (node.children == null) onFolderExpand?.(currentPath, node);
              toggleFolder(currentPath);
              onSelectItem?.(currentPath, "folder", event);
              return;
            }
            onSelectItem?.(currentPath, "file", event);
            const hasModifier = event?.metaKey || event?.ctrlKey || event?.shiftKey;
            if (!hasModifier) onFileSelect?.(currentPath, event);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            if (!disabled) onContextMenu?.(currentPath, isFolder ? "folder" : "file", event);
          }}
        >
          {isFolder ? (
            <>
              {folderLoading ? <span style={{ width: 12, textAlign: "center" }}>…</span> : (expanded ? <FaChevronDown /> : <FaChevronRight />)}
              {expanded ? (
                <FaFolderOpen color="var(--color-warning)" />
              ) : (
                <FaFolder color="var(--color-warning)" />
              )}
            </>
          ) : (
            <FaFile color="var(--color-info)" />
          )}
          <ItemName>{node.name}</ItemName>
        </TreeItem>

        {isFolder &&
          expanded &&
          Array.isArray(node.children) && node.children.map((child) =>
            renderTreeItem(child, currentPath, depth + 1)
          )}
      </React.Fragment>
    );
  };

  return (
    <BrowserContainer>
      {fileTree && renderTreeItem(fileTree)}
    </BrowserContainer>
  );
};

export default FileBrowser;
