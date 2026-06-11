import { PageProps } from "$fresh/server.ts";

export default function Layout({ Component }: PageProps) {
  return (
    <div class="min-h-screen bg-gray-50">
      <nav class="bg-white shadow-sm border-b border-gray-200">
        <div class="max-w-screen-xl mx-auto px-4">
          <div class="flex justify-between h-16">
            <div class="flex items-center">
              <a href="/" class="text-xl font-bold text-indigo-600">
                Fresh App
              </a>
            </div>
            <div class="flex items-center space-x-4">
              <a href="/" class="text-gray-600 hover:text-gray-900">
                Home
              </a>
            </div>
          </div>
        </div>
      </nav>
      <main>
        <Component />
      </main>
      <footer class="bg-white border-t border-gray-200 mt-auto">
        <div class="max-w-screen-xl mx-auto px-4 py-6">
          <p class="text-center text-gray-500 text-sm">
            Powered by Fresh & Deno
          </p>
        </div>
      </footer>
    </div>
  );
}
