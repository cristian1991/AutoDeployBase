import { useStore } from '@builder.io/mitosis';

export interface SettingField {
  key: string;
  type: 'string' | 'number' | 'boolean' | 'email' | 'select' | 'textarea' | 'password';
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
}

export interface SettingsFormProps {
  title?: string;
  description?: string;
  fields: SettingField[];
  values: Record<string, any>;
  loading?: boolean;
  saving?: boolean;
  errors?: Record<string, string>;
  onSubmit?: (values: Record<string, any>) => void;
  onChange?: (key: string, value: any) => void;
}

export default function SettingsForm(props: SettingsFormProps) {
  const state = useStore({
    localValues: {} as Record<string, any>
  });

  function getValue(key: string) {
    if (state.localValues[key] !== undefined) {
      return state.localValues[key];
    }
    return props.values[key] ?? '';
  }

  function handleChange(key: string, value: any) {
    state.localValues = { ...state.localValues, [key]: value };
    props.onChange?.(key, value);
  }

  function handleSubmit(e: any) {
    e.preventDefault();

    const values: Record<string, any> = {};
    props.fields.forEach((field: SettingField) => {
      values[field.key] = getValue(field.key);
    });

    props.onSubmit?.(values);
  }

  function getError(key: string) {
    return props.errors ? props.errors[key] : '';
  }

  return (
    <div class="settings-form">
      {props.title && <h2 class="form-title">{props.title}</h2>}
      {props.description && <p class="form-description">{props.description}</p>}

      <form onSubmit={(e: any) => handleSubmit(e)}>
        {props.fields.map((field: SettingField) => (
          <div key={field.key} class="form-group">
            <label class="form-label">
              {field.label}
              {field.required && <span class="required-mark">*</span>}
            </label>
            {field.description && <p class="field-description">{field.description}</p>}

            {field.type === 'boolean' ? (
              <label class="toggle-field">
                <input
                  type="checkbox"
                  checked={!!getValue(field.key)}
                  onChange={(e: any) => handleChange(field.key, e.target.checked)}
                  disabled={props.loading || props.saving}
                  class="toggle-input"
                />
                <span class="toggle-slider" />
              </label>
            ) : field.type === 'select' ? (
              <select
                value={getValue(field.key)}
                onChange={(e: any) => handleChange(field.key, e.target.value)}
                disabled={props.loading || props.saving}
                class={`form-select ${getError(field.key) ? 'error' : ''}`}
              >
                <option value="">Select...</option>
                {field.options?.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' ? (
              <textarea
                value={getValue(field.key)}
                placeholder={field.placeholder}
                onChange={(e: any) => handleChange(field.key, e.target.value)}
                disabled={props.loading || props.saving}
                class={`form-textarea ${getError(field.key) ? 'error' : ''}`}
                rows={4}
              />
            ) : (
              <input
                type={
                  field.type === 'number'
                    ? 'number'
                    : field.type === 'email'
                      ? 'email'
                      : field.type === 'password'
                        ? 'password'
                        : 'text'
                }
                value={getValue(field.key)}
                placeholder={field.placeholder}
                onChange={(e: any) => handleChange(field.key, e.target.value)}
                disabled={props.loading || props.saving}
                class={`form-input ${getError(field.key) ? 'error' : ''}`}
              />
            )}

            {getError(field.key) && <span class="field-error">{getError(field.key)}</span>}
          </div>
        ))}

        <div class="form-actions">
          <button type="submit" disabled={props.loading || props.saving} class="btn btn-primary">
            {props.saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
