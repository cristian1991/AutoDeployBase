import { Head } from "$fresh/runtime.ts";
import { PageProps } from "$fresh/server.ts";

export default function Error500Page({ error }: PageProps) {
  return (
    <>
      <Head>
        <title>500 - Internal Server Error</title>
      </Head>
      <div class="px-4 py-8 mx-auto max-w-screen-md">
        <div class="flex flex-col items-center justify-center">
          <h1 class="text-4xl font-bold text-red-600">500</h1>
          <p class="my-4 text-gray-600">Internal Server Error</p>
          <p class="text-sm text-gray-400">
            {(error as Error)?.message || "Something went wrong"}
          </p>
          <a href="/" class="mt-4 text-indigo-600 hover:underline">
            Go back home
          </a>
        </div>
      </div>
    </>
  );
}
