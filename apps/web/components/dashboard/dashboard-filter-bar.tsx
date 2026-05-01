"use client";

import { Toolbar } from "@/components/shared";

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

type DashboardFilterBarProps = {
  fields: FilterField[];
  className?: string;
};

export function DashboardFilterBar({
  fields,
  className,
}: DashboardFilterBarProps) {
  return (
    <Toolbar className="dashboard-filter-toolbar" fieldsClassName={className ?? "dashboard-filter-bar"}>
      {fields.map((field) =>
        field.type === "search" ? (
          <label className="job-field" key={field.key}>
            <span>{field.label}</span>
            <input
              className="job-input"
              onChange={(event) => field.onChange(event.target.value)}
              placeholder={field.placeholder}
              value={field.value}
            />
          </label>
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
  );
}
