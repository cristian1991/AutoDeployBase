import { Head } from "$fresh/runtime.ts";
import { Handlers, PageProps } from "$fresh/server.ts";
import { Card } from "@/components/Card.tsx";
import { Button } from "@/components/Button.tsx";

interface ${name} {
  id: string;
${fields.map(f => `  ${f.name}: ${mapFieldTypeToTS(f.type)};`).join('\n')}
}

export const handler: Handlers<${name}[]> = {
  async GET(_req, ctx) {
    const res = await fetch(`${new URL(_req.url).origin}/api/${plural}`);
    const items = await res.json();
    return ctx.render(items);
  },
};

export default function ${name}List({ data }: PageProps<${name}[]>) {
  return (
    <>
      <Head>
        <title>${name} List</title>
      </Head>
      <div class="px-4 py-8 mx-auto max-w-screen-lg">
        <div class="flex justify-between items-center mb-6">
          <h1 class="text-2xl font-bold">${name} List</h1>
          <Button href="/${plural}/create">Add New</Button>
        </div>

        <div class="grid gap-4">
          {data.length === 0 ? (
            <p class="text-gray-500">No ${plural} found.</p>
          ) : (
            data.map((item) => (
              <Card key={item.id}>
                <div class="flex justify-between items-center">
                  <div>
${fields.slice(0, 2).map(f => `                    <p>${f.name}: {item.${f.name}}</p>`).join('\n')}
                  </div>
                  <div class="flex gap-2">
                    <Button href={`/${plural}/${item.id}`}>Edit</Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  );
}
