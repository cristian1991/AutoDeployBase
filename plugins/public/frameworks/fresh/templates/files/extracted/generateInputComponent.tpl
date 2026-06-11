import { JSX } from "preact";

type InputProps = JSX.HTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
};

export function Input(props: InputProps) {
  const { label, error, class: className, id, ...rest } = props;
  const inputId = id || `input-${Math.random().toString(36).slice(2)}`;

  return (
    <div class="w-full">
      {label && (
        <label
          for={inputId}
          class="block text-sm font-medium text-gray-700 mb-1"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...rest}
        class={`
          w-full px-4 py-2 border rounded-lg
          focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent
          ${error ? "border-red-500" : "border-gray-300"}
          ${className || ""}
        `}
      />
      {error && (
        <p class="mt-1 text-sm text-red-500">{error}</p>
      )}
    </div>
  );
}
