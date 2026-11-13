# FolderPickerModal

Modal that shows a `FileBrowser` tree and confirms a folder: for "move to…" and "save into…" flows.

```jsx
{open && <FolderPickerModal fileTree={tree} onClose={close} onConfirm={(path) => move(path)} confirmLabel="Move here" />}
```

Props: `fileTree` (`{ name, type, children }`), `onConfirm(path)`, `onClose`, `title` ("Move to…"),
`confirmLabel` ("Move here"). Selecting a file never replaces the folder selection; confirm stays disabled
until a folder is chosen. Cancel and the modal's close both call `onClose`.
