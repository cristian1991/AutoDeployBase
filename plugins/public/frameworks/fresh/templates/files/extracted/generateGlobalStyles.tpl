@tailwind base;
@tailwind components;
@tailwind utilities;

/* Custom global styles */
html {
  scroll-behavior: smooth;
}

body {
  @apply antialiased;
}

/* Focus visible styles */
:focus-visible {
  @apply outline-none ring-2 ring-primary-500 ring-offset-2;
}
