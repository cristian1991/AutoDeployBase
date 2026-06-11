<template>
  <div class="settings-form">
    <template v-if="title">
      <h2 class="form-title">{{ title }}</h2>
    </template>

    <template v-if="description">
      <p class="form-description">{{ description }}</p>
    </template>

    <form @submit="handleSubmit($event)">
      <template :key="field.key" v-for="(field, index) in fields">
        <div class="form-group">
          <label class="form-label"
            >{{ field.label }}
            <template v-if="field.required">
              <span class="required-mark">*</span>
            </template>
          </label>
          <template v-if="field.description">
            <p class="field-description">{{ field.description }}</p>
          </template>

          <template v-if="field.type === 'boolean'">
            <label class="toggle-field"
              ><input
                type="checkbox"
                class="toggle-input"
                :checked="!!getValue(field.key)"
                @change="handleChange(field.key, $event.target.checked)"
                :disabled="loading || saving" /><span
                class="toggle-slider"
              ></span
            ></label>
          </template>

          <template v-else>
            <template v-if="field.type === 'select'">
              <select
                :value="getValue(field.key)"
                @change="handleChange(field.key, $event.target.value)"
                :disabled="loading || saving"
                :class="`form-select ${getError(field.key) ? 'error' : ''}`"
              >
                <option value="">Select...</option>
                <template
                  :key="opt.value"
                  v-for="(opt, index) in field.options"
                >
                  <option :value="opt.value">{{ opt.label }}</option>
                </template>
              </select>
            </template>

            <template v-else>
              <template v-if="field.type === 'textarea'">
                <textarea
                  :value="getValue(field.key)"
                  :placeholder="field.placeholder"
                  @change="handleChange(field.key, $event.target.value)"
                  :disabled="loading || saving"
                  :class="`form-textarea ${getError(field.key) ? 'error' : ''}`"
                  :rows="4"
                ></textarea>
              </template>

              <template v-else>
                <input
                  :type="
                    field.type === 'number'
                      ? 'number'
                      : field.type === 'email'
                      ? 'email'
                      : field.type === 'password'
                      ? 'password'
                      : 'text'
                  "
                  :value="getValue(field.key)"
                  :placeholder="field.placeholder"
                  @change="handleChange(field.key, $event.target.value)"
                  :disabled="loading || saving"
                  :class="`form-input ${getError(field.key) ? 'error' : ''}`"
                />
              </template>
            </template>
          </template>

          <template v-if="getError(field.key)">
            <span class="field-error">{{ getError(field.key) }}</span>
          </template>
        </div>
      </template>
      <div class="form-actions">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="loading || saving"
        >
          <template v-if="saving"> Saving... </template>

          <template v-else> Save Settings </template>
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { ref } from "vue";

const props = defineProps([
  "values",
  "onChange",
  "fields",
  "onSubmit",
  "errors",
  "title",
  "description",
  "loading",
  "saving",
]);
const localValues = ref({});

function getValue(key) {
  if (localValues.value[key] !== undefined) {
    return localValues.value[key];
  }
  return props.values[key] ?? "";
}
function handleChange(key, value) {
  localValues.value = {
    ...localValues.value,
    [key]: value,
  };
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
</script>