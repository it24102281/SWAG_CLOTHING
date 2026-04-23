// components/DragDropSelector.js
// Reusable drag-and-drop component for selecting multiple items

import React, { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FiX, FiMove } from "react-icons/fi";
import "./DragDropSelector.css";

const DropdownSelector = ({
  label,
  items,
  selectedIds,
  onToggleItem,
  title,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedCount = selectedIds.length;
  const buttonText =
    selectedCount === 0
      ? `Select ${label || "items"}`
      : `${selectedCount} selected`;

  return (
    <div className="dropdown-selector">
      <label className="selector-label">{label}</label>
      <button
        type="button"
        className={`dropdown-toggle ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span>{buttonText}</span>
        <span className="dropdown-caret">{isOpen ? "▲" : "▼"}</span>
      </button>

      {isOpen && (
        <div className="dropdown-menu">
          <div className="dropdown-title">{title}</div>
          <div className="dropdown-options">
            {items.map((item) => {
              const isChecked = selectedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  className={`dropdown-option ${isChecked ? "selected" : ""}`.trim()}
                  onClick={() => onToggleItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onToggleItem(item);
                    }
                  }}
                >
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Individual draggable item component
 */
const DraggableItem = ({ id, label, onRemove }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="draggable-item">
      <span className="grip-icon" {...listeners} {...attributes}>
        <FiMove />
      </span>
      <span className="item-label">{label}</span>
      <button className="remove-btn" onClick={() => onRemove(id)} type="button">
        <FiX />
      </button>
    </div>
  );
};

/**
 * Available items list (source)
 */
const AvailableItems = ({
  items,
  onItemClick,
  selectedIds,
  title = "Available Items",
}) => {
  return (
    <div className="available-items">
      <h5>{title}</h5>
      <div className="items-list">
        {items.map((item) => (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => onItemClick(item)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onItemClick(item);
              }
            }}
            className={`available-item ${selectedIds.includes(item.id) ? "selected" : ""}`}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Main DragDropSelector Component
 * Props:
 *   - label: String - Label for the selector (e.g., "Select Gender")
 *   - availableItems: Array - List of { id, label } objects
 *   - selectedItems: Array - Currently selected item IDs
 *   - onSelectionChange: Function - Callback when selection changes
 */
const DragDropSelector = ({
  label,
  availableItems,
  availableTitle,
  selectedItems = [],
  onSelectionChange,
  showSelectedPanel = true,
  variant = "list",
}) => {
  const mapIdsToItems = useCallback(
    (ids) =>
      ids.map((id) => {
        const item = availableItems.find((ai) => ai.id === id);
        return item || { id, label: id };
      }),
    [availableItems],
  );

  const [items, setItems] = useState(mapIdsToItems(selectedItems));

  useEffect(() => {
    const nextItems = mapIdsToItems(selectedItems);
    setItems((prevItems) => {
      const isSame =
        prevItems.length === nextItems.length &&
        prevItems.every(
          (item, index) =>
            item.id === nextItems[index]?.id &&
            item.label === nextItems[index]?.label,
        );

      return isSame ? prevItems : nextItems;
    });
  }, [selectedItems, mapIdsToItems]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      distance: 8,
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleToggleItem = (item) => {
    if (items.some((selected) => selected.id === item.id)) {
      const newItems = items.filter((selected) => selected.id !== item.id);
      setItems(newItems);
      const newIds = newItems.map((selected) => selected.id);
      onSelectionChange(newIds);
      return;
    }

    const newItems = [...items, item];
    setItems(newItems);
    const newIds = newItems.map((selected) => selected.id);
    onSelectionChange(newIds);
  };

  const handleRemoveItem = (id) => {
    const newItems = items.filter((item) => item.id !== id);
    setItems(newItems);
    const newIds = newItems.map((item) => item.id);
    onSelectionChange(newIds);
  };

  const handleDndDragEnd = (event) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setItems((prevItems) => {
        const oldIndex = prevItems.findIndex((item) => item.id === active.id);
        const newIndex = prevItems.findIndex((item) => item.id === over.id);
        const newItems = arrayMove(prevItems, oldIndex, newIndex);
        const newIds = newItems.map((item) => item.id);
        onSelectionChange(newIds);
        return newItems;
      });
    }
  };

  const selectedIds = items.map((item) => item.id);

  if (variant === "dropdown") {
    return (
      <DropdownSelector
        label={label}
        items={availableItems}
        selectedIds={selectedIds}
        onToggleItem={handleToggleItem}
        title={availableTitle || "Options"}
      />
    );
  }

  return (
    <div className="drag-drop-selector">
      <label className="selector-label">{label}</label>

      <div
        className={`selector-container ${showSelectedPanel ? "" : "single-column"}`.trim()}
      >
        {/* Available Items */}
        <AvailableItems
          items={availableItems}
          onItemClick={handleToggleItem}
          selectedIds={selectedIds}
          title={availableTitle}
        />

        {showSelectedPanel && (
          <div className="selected-items-section">
            <h5>Selected Items ({items.length})</h5>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDndDragEnd}
            >
              <div className="drop-zone">
                {items.length === 0 ? (
                  <p className="drop-hint">
                    Click from available list to select
                  </p>
                ) : (
                  <SortableContext
                    items={items.map((item) => item.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="selected-items-list">
                      {items.map((item) => (
                        <DraggableItem
                          key={item.id}
                          id={item.id}
                          label={item.label}
                          onRemove={handleRemoveItem}
                        />
                      ))}
                    </div>
                  </SortableContext>
                )}
              </div>
            </DndContext>
          </div>
        )}
      </div>
    </div>
  );
};

export default DragDropSelector;
