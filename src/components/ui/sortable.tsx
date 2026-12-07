"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

type SortableId = number | string;

type SortableItemContextValue = {
  disabled: boolean;
  /** Props (ref, atributos de acessibilidade e listeners) que ativam o arrasto. */
  handleProps: React.ComponentProps<"button">;
};

const SortableDisabledContext = React.createContext(false);
const SortableItemContext =
  React.createContext<null | SortableItemContextValue>(null);

/**
 * Lista reordenável por arrastar (e por teclado). É controlada: quem usa guarda a
 * ordem em `value` e recebe a nova ordem em `onValueChange` ao soltar o item.
 */
function Sortable({
  children,
  className,
  disabled = false,
  onValueChange,
  orientation = "vertical",
  value,
  ...props
}: Omit<React.ComponentProps<"div">, "onChange"> & {
  disabled?: boolean;
  onValueChange: (value: SortableId[]) => void;
  orientation?: "grid" | "vertical";
  value: SortableId[];
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = value.indexOf(active.id as SortableId);
    const to = value.indexOf(over.id as SortableId);
    if (from === -1 || to === -1) return;
    onValueChange(arrayMove(value, from, to));
  };

  return (
    <DndContext
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      sensors={sensors}
    >
      <SortableContext
        disabled={disabled}
        items={value}
        strategy={
          orientation === "grid"
            ? rectSortingStrategy
            : verticalListSortingStrategy
        }
      >
        <SortableDisabledContext.Provider value={disabled}>
          <div
            className={cn(
              orientation === "grid"
                ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "flex flex-col gap-4",
              className,
            )}
            data-orientation={orientation}
            data-slot="sortable"
            {...props}
          >
            {children}
          </div>
        </SortableDisabledContext.Provider>
      </SortableContext>
    </DndContext>
  );
}

/** Alça de arrasto de um `SortableItem`; some quando a lista está desabilitada. */
function SortableHandle({
  "aria-label": ariaLabel = "Reordenar",
  className,
  ...props
}: React.ComponentProps<"button">) {
  const item = React.useContext(SortableItemContext);
  if (!item)
    throw new Error("SortableHandle deve estar dentro de SortableItem.");
  if (item.disabled) return null;

  return (
    <button
      aria-label={ariaLabel}
      className={cn(
        "inline-flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing",
        className,
      )}
      data-slot="sortable-handle"
      type="button"
      {...item.handleProps}
      {...props}
    >
      <GripVerticalIcon className="size-4" />
    </button>
  );
}

function SortableItem({
  children,
  className,
  style,
  value,
  ...props
}: React.ComponentProps<"div"> & { value: SortableId }) {
  const disabled = React.useContext(SortableDisabledContext);
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ disabled, id: value });

  const context = React.useMemo<SortableItemContextValue>(
    () => ({
      disabled,
      handleProps: {
        ...attributes,
        ...listeners,
        ref: setActivatorNodeRef,
      } as React.ComponentProps<"button">,
    }),
    [attributes, disabled, listeners, setActivatorNodeRef],
  );

  return (
    <SortableItemContext.Provider value={context}>
      <div
        className={cn(isDragging && "relative z-10 opacity-80", className)}
        data-dragging={isDragging || undefined}
        data-slot="sortable-item"
        ref={setNodeRef}
        style={{
          ...style,
          transform: CSS.Transform.toString(transform),
          transition,
        }}
        {...props}
      >
        {children}
      </div>
    </SortableItemContext.Provider>
  );
}

export { Sortable, SortableHandle, SortableItem };
export type { SortableId };
