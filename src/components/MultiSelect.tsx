import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface Option<T extends string | number> {
  value: T;
  label: string;
  hint?: string;
}

interface MultiSelectProps<T extends string | number> {
  label: string;
  options: Option<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
  placeholder?: string;
}

export function MultiSelect<T extends string | number>({
  label,
  options,
  selected,
  onChange,
  placeholder = "请选择"
}: MultiSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function toggle(value: T) {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  function selectAll() {
    onChange(options.map((option) => option.value));
  }

  const selectedLabels = options
    .filter((option) => selected.includes(option.value))
    .map((option) => option.label);

  return (
    <div className="multi-select" ref={rootRef}>
      <label>{label}</label>
      <button
        type="button"
        className={`multi-select-trigger ${open ? "is-open" : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={selectedLabels.length ? "" : "placeholder"}>
          {selectedLabels.length
            ? selectedLabels.length === options.length
              ? `已选择全部（${selectedLabels.length}项）`
              : `已选择 ${selectedLabels.length} 项`
            : placeholder}
        </span>
        <ChevronDown size={17} />
      </button>

      {selectedLabels.length > 0 && selectedLabels.length < options.length && (
        <div className="multi-select-chips">
          {selectedLabels.slice(0, 4).map((labelText) => (
            <span key={labelText}>{labelText}</span>
          ))}
          {selectedLabels.length > 4 && <span>+{selectedLabels.length - 4}</span>}
        </div>
      )}

      {open && (
        <div className="multi-select-menu">
          <div className="multi-select-menu-head">
            <span>多选</span>
            <div>
              <button type="button" onClick={selectAll}>
                全选
              </button>
              <button type="button" onClick={() => onChange([])}>
                <X size={13} /> 清空
              </button>
            </div>
          </div>
          <div className="multi-select-options">
            {options.map((option) => {
              const active = selected.includes(option.value);
              return (
                <button
                  type="button"
                  key={String(option.value)}
                  className={active ? "is-selected" : ""}
                  onClick={() => toggle(option.value)}
                >
                  <span className="checkbox-visual">
                    {active && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span>
                    <strong>{option.label}</strong>
                    {option.hint && <small>{option.hint}</small>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
