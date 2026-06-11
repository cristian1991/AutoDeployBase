"use client";
import * as React from "react";
import { useState } from "react";

function SettingsForm(props) {
  const [localValues, setLocalValues] = useState(() => ({}));

  function getValue(key) {
    if (localValues[key] !== undefined) {
      return localValues[key];
    }
    return props.values[key] ?? "";
  }

  function handleChange(key, value) {
    setLocalValues({
      ...localValues,
      [key]: value,
    });
    props.onChange?.(key, value);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const values = {};
    props.fields.forEach((field) => {
      values[field.key] = getValue(field.key);
    });
    props.onSubmit?.(values);
  }

  function getError(key) {
    return props.errors ? props.errors[key] : "";
  }

  return (
    <div className="settings-form">
      {props.title ? <h2 className="form-title">{props.title}</h2> : null}
      {props.description ? (
        <p className="form-description">{props.description}</p>
      ) : null}
      <form onSubmit={(e) => handleSubmit(e)}>
        {props.fields?.map((field) => (
          <div className="form-group" key={field.key}>
            <label className="form-label">
              {field.label}
              {field.required ? <span className="required-mark">*</span> : null}
            </label>
            {field.description ? (
              <p className="field-description">{field.description}</p>
            ) : null}
            {field.type === "boolean" ? (
              <label className="toggle-field">
                <input
                  type="checkbox"
                  className="toggle-input"
                  checked={!!getValue(field.key)}
                  onChange={(e) => handleChange(field.key, e.target.checked)}
                  disabled={props.loading || props.saving}
                />
                <span className="toggle-slider" />
              </label>
            ) : field.type === "select" ? (
              <select
                value={getValue(field.key)}
                onChange={(e) => handleChange(field.key, e.target.value)}
                disabled={props.loading || props.saving}
                className={`form-select ${getError(field.key) ? "error" : ""}`}
              >
                <option value="">Select...</option>
                {field.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea
                value={getValue(field.key)}
                placeholder={field.placeholder}
                onChange={(e) => handleChange(field.key, e.target.value)}
                disabled={props.loading || props.saving}
                className={`form-textarea ${
                  getError(field.key) ? "error" : ""
                }`}
                rows={4}
              />
            ) : (
              <>
                <input
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "email"
                      ? "email"
                      : field.type === "password"
                      ? "password"
                      : "text"
                  }
                  value={getValue(field.key)}
                  placeholder={field.placeholder}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                  disabled={props.loading || props.saving}
                  className={`form-input ${getError(field.key) ? "error" : ""}`}
                />
              </>
            )}
            {getError(field.key) ? (
              <span className="field-error">{getError(field.key)}</span>
            ) : null}
          </div>
        ))}
        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={props.loading || props.saving}
          >
            {props.saving ? <>Saving...</> : <>Save Settings</>}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SettingsForm;
