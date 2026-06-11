import { Handlers } from "$fresh/server.ts";
import { get, set, list, del } from "@/lib/db.ts";

interface ${name} {
  id: string;
${fields.map(f => `  ${f.name}: ${mapFieldTypeToTS(f.type)};`).join('\n')}
  createdAt: string;
  updatedAt: string;
}

export const handler: Handlers = {
  // List all ${plural}
  async GET(_req) {
    try {
      const items = await list<${name}>(["${plural}"]);
      return new Response(JSON.stringify(items.map(i => i.value)), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  },

  // Create ${nameLower}
  async POST(req) {
    try {
      const body = await req.json();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      const item: ${name} = {
        id,
        ...body,
        createdAt: now,
        updatedAt: now,
      };

      await set(["${plural}", id], item);

      return new Response(JSON.stringify(item), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
  },
};
