import { JSX } from "preact";
import { IS_BROWSER } from "$fresh/runtime.ts";

type ButtonProps = JSX.HTMLAttributes<HTMLButtonElement> & {
  href?: string;
};

export function Button(props: ButtonProps) {
  const { href, children, class: className, ...rest } = props;

  const baseStyles = `
    px-4 py-2 rounded-lg font-medium transition-all duration-200
    bg-indigo-600 text-white hover:bg-indigo-700
    focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
    disabled:opacity-50 disabled:cursor-not-allowed
    ${className || ""}
  `;

  if (href) {
    return (
      <a href={href} class={baseStyles}>
        {children}
      </a>
    );
  }

  return (
    <button
      {...rest}
      disabled={!IS_BROWSER || props.disabled}
      class={baseStyles}
    >
      {children}
    </button>
  );
}
