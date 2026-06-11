import { ComponentChildren } from "preact";

interface CardProps {
  title?: string;
  children: ComponentChildren;
  class?: string;
}

export function Card(props: CardProps) {
  const { title, children, class: className } = props;

  return (
    <div
      class={`
        bg-white rounded-xl shadow-sm border border-gray-200
        overflow-hidden
        ${className || ""}
      `}
    >
      {title && (
        <div class="px-6 py-4 border-b border-gray-200">
          <h3 class="text-lg font-semibold text-gray-900">{title}</h3>
        </div>
      )}
      <div class="p-6">{children}</div>
    </div>
  );
}
