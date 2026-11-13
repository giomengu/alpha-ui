import React, { useState } from "react";
import styled from "styled-components";
import Modal from "./Modal";
import FileBrowser from "./FileBrowser";

const Layout = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 360px;
  max-width: 90vw;
`;

const Title = styled.h3`
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
`;

const TreeBox = styled.div`
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm-scaled, 6px);
  background: var(--color-bg);
  height: 320px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const SelectedPath = styled.div`
  font-size: 12px;
  color: var(--color-text-muted);
  padding: 6px 10px;
  background: var(--color-panel);
  border-radius: var(--radius-sm-scaled, 6px);
  min-height: 28px;
  word-break: break-all;
`;

const ButtonRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;

const Btn = styled.button`
  padding: 6px 16px;
  border-radius: var(--radius-sm-scaled, 6px);
  border: 1px solid var(--color-border);
  cursor: pointer;
  font-size: 13px;
  background: ${(props) => (props.$primary ? "var(--color-accent)" : "transparent")};
  color: ${(props) => (props.$primary ? "#fff" : "var(--color-text)")};

  &:hover {
    opacity: 0.85;
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;

/**
 * Modal folder picker — shows a file tree with only folders selectable.
 *
 * Props:
 *   fileTree     - tree node { name, type, children }
 *   onConfirm    - (folderPath: string) => void
 *   onClose      - () => void
 *   title        - string (default "Move to…")
 *   confirmLabel - string (default "Move here")
 */
const FolderPickerModal = ({
  fileTree,
  onConfirm,
  onClose,
  title = "Move to…",
  confirmLabel = "Move here",
}) => {
  const [selectedFolder, setSelectedFolder] = useState(null);

  const handleSelect = (path, type) => {
    if (type === "folder") setSelectedFolder(path);
  };

  return (
    <Modal onClose={onClose} scrollBody={false}>
      <Layout>
        <Title>{title}</Title>
        <TreeBox>
          <FileBrowser
            fileTree={fileTree}
            onSelectItem={handleSelect}
            selectedPaths={selectedFolder ? [selectedFolder] : []}
            primaryPath={selectedFolder}
            foldersOnly={false}
            defaultExpanded={false}
          />
        </TreeBox>
        <SelectedPath>
          {selectedFolder ? selectedFolder : <span style={{ opacity: 0.5 }}>No folder selected</span>}
        </SelectedPath>
        <ButtonRow>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn $primary disabled={!selectedFolder} onClick={() => selectedFolder && onConfirm(selectedFolder)}>
            {confirmLabel}
          </Btn>
        </ButtonRow>
      </Layout>
    </Modal>
  );
};

export default FolderPickerModal;
