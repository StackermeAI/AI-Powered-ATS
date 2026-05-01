"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Toolbar } from "@/components/shared";

type FilterSelectOption = {
  label: string;
  value: string;
};

type FilterField =
  | {
      type: "search";
      key: string;
      label: string;
      placeholder: string;
      value: string;
      onChange: (value: string) => void;
    }
  | {
      type: "select";
      key: string;
      label: string;
      value: string;
      onChange: (value: string) => void;
      options: FilterSelectOption[];
      disabled?: boolean;
    };

type ActiveFilter = {
  key: string;
  label: string;
  onRemove: () => void;
};

type SavedView = {
  key: string;
  label: string;
  description?: string;
  isActive?: boolean;
  onSelect: () => void;
};

type DashboardFilterBarProps = {
  fields: FilterField[];
  activeFilters?: ActiveFilter[];
  className?: string;
  onClearAll?: () => void;
  resultCount?: number;
  resultLabel?: string;
  savedViews?: SavedView[];
};

export function DashboardFilterBar({
  activeFilters = [],
  fields,
  className,
  onClearAll,
  resultCount,
  resultLabel = "results",
  savedViews = [],
}: DashboardFilterBarProps) {
  const hasActiveFilters = activeFilters.length > 0;

  return (
    <div className="dashboard-filter-stack">
      {savedViews.length > 0 ? (
        <div className="dashboard-saved-views" aria-label="Saved filter views">
          {savedViews.map((view) => (
            <button
              aria-pressed={view.isActive}
              className={`saved-view-chip${view.isActive ? " is-active" : ""}`}
              key={view.key}
              onClick={view.onSelect}
              title={view.description}
              type="button"
            >
              {view.label}
            </button>
          ))}
        </div>
      ) : null}

      <Toolbar
        actions={
          <div className="dashboard-filter-actions">
            {typeof resultCount === "number" ? (
              <Badge tone="info">
                {resultCount} {resultCount === 1 ? resultLabel.replace(/s$/, "") : resultLabel}
              </Badge>
            ) : null}
            {onClearAll ? (
              <Button disabled={!hasActiveFilters} onClick={onClearAll} size="sm" type="button" variant="secondary">
                Clear all
              </Button>
            ) : null}
          </div>
        }
        className="dashboard-filter-toolbar"
        fieldsClassName={className ?? "dashboard-filter-bar"}
      >
        {fields.map((field) =>
          field.type === "search" ? (
            <DebouncedSearchField field={field} key={field.key} />
          ) : (
            <label className="job-field applications-filter-field" key={field.key}>
              <span>{field.label}</span>
              <select
                className="job-select"
                disabled={field.disabled}
                onChange={(event) => field.onChange(event.target.value)}
                value={field.value}
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
      </Toolbar>

      {hasActiveFilters ? (
        <div className="active-filter-list" aria-label="Active filters">
          {activeFilters.map((filter) => (
            <button className="active-filter-chip" key={filter.key} onClick={filter.onRemove} type="button">
              <span>{filter.label}</span>
              <strong aria-hidden="true">x</strong>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DebouncedSearchField({ field }: { field: Extract<FilterField, { type: "search" }> }) {
  const { label, onChange, placeholder, value } = field;
  const [draftValue, setDraftValue] = useState(field.value);

  useEffect(() => {
    setDraftValue(value);
  }, [value]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (draftValue !== value) {
        onChange(draftValue);
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [draftValue, onChange, value]);

  return (
    <label className="job-field">
      <span>{label}</span>
      <input
        className="job-input"
        onChange={(event) => setDraftValue(event.target.value)}
        placeholder={placeholder}
        value={draftValue}
      />
    </label>
  );
}
