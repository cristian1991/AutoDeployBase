import { $, Fragment, component$, h, useStore } from "@builder.io/qwik";

export const getValue = function getValue(props, state, key) {
  if (state.localValues[key] !== undefined) {
    return state.localValues[key];
  }
  return props.values[key] ?? "";
};
export const handleChange = function handleChange(props, state, key, value) {
  state.localValues = {
    ...state.localValues,
    [key]: value,
  };
  props.onChange?.(key, value);
};
export const handleSubmit = function handleSubmit(props, state, e) {
  e.preventDefault();
  const values = {};
  props.fields.forEach((field) => {
    values[field.key] = state.getValue(field.key);
  });
  props.onSubmit?.(values);
};
export const getError = function getError(props, state, key) {
  return props.errors ? props.errors[key] : "";
};
export const SettingsForm = component$((props) => {
  const state = useStore({ localValues: {} });

  return (
    <div class="settings-form">
      {props.title ? <h2 class="form-title">{props.title}</h2> : null}
      {props.description ? (
        <p class="form-description">{props.description}</p>
      ) : null}
      <form onSubmit$={$((event) => state.handleSubmit(e))}>
        {(props.fields || []).map((field) => {
          return (
            <div class="form-group" key={field.key}>
              <label class="form-label">
                {field.label}
                {field.required ? <span class="required-mark">*</span> : null}
              </label>
              {field.description ? (
                <p class="field-description">{field.description}</p>
              ) : null}
              {field.type === "boolean" ? (
                <label class="toggle-field">
                  <input
                    type="checkbox"
                    class="toggle-input"
                    checked={(() => {
                      !!state.getValue(field.key);
                    })()}
                    onChange$={$((event) =>
                      state.handleChange(field.key, e.target.checked)
                    )}
                    disabled={props.loading || props.saving}
                  />
                  <span class="toggle-slider"></span>
                </label>
              ) : field.type === "select" ? (
                <select
                  value={state.getValue(field.key)}
                  onChange$={$((event) =>
                    state.handleChange(field.key, e.target.value)
                  )}
                  disabled={props.loading || props.saving}
                  class={`form-select ${
                    state.getError(field.key) ? "error" : ""
                  }`}
                >
                  <option value="">Select...</option>
                  {(field.options || []).map((opt) => {
                    return (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    );
                  })}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  value={state.getValue(field.key)}
                  placeholder={field.placeholder}
                  onChange$={$((event) =>
                    state.handleChange(field.key, e.target.value)
                  )}
                  disabled={props.loading || props.saving}
                  class={`form-textarea ${
                    state.getError(field.key) ? "error" : ""
                  }`}
                  rows={4}
                ></textarea>
              ) : (
                <input
                  type={(() => {
                    field.type === "number"
                      ? "number"
                      : field.type === "email"
                      ? "email"
                      : field.type === "password"
                      ? "password"
                      : "text";
                  })()}
                  value={state.getValue(field.key)}
                  placeholder={field.placeholder}
                  onChange$={$((event) =>
                    state.handleChange(field.key, e.target.value)
                  )}
                  disabled={props.loading || props.saving}
                  class={`form-input ${
                    state.getError(field.key) ? "error" : ""
                  }`}
                />
              )}
              {state.getError(field.key) ? (
                <span class="field-error">{state.getError(field.key)}</span>
              ) : null}
            </div>
          );
        })}
        <div class="form-actions">
          <button
            type="submit"
            class="btn btn-primary"
            disabled={props.loading || props.saving}
          >
            {props.saving ? <>Saving...</> : <>Save Settings</>}
          </button>
        </div>
      </form>
    </div>
  );
});

export default SettingsForm;
