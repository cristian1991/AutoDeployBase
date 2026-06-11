import { Head } from "$fresh/runtime.ts";
import Counter from "../islands/Counter.tsx";
import { Button } from "../components/Button.tsx";

export default function Home() {
  return (
    <>
      <Head>
        <title>${titleCase}</title>
      </Head>
      <div class="px-4 py-8 mx-auto max-w-screen-md">
        <div class="flex flex-col items-center justify-center">
          <img
            class="my-6"
            src="/logo.svg"
            width="128"
            height="128"
            alt="Fresh logo"
          />
          <h1 class="text-4xl font-bold text-gray-900">
            Welcome to ${titleCase}
          </h1>
          <p class="my-4 text-gray-600">
            Built with Fresh - The next-gen web framework for Deno
          </p>

          <div class="my-8">
            <Counter start={0} />
          </div>

          <div class="flex gap-4">
            <Button href="/api/health">
              Check API Health
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
