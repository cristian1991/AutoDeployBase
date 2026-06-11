import { Handlers } from "$fresh/server.ts";
import { get, set, del } from "@/lib/db.ts";

interface ${name} {
  id: string;
${fields.map(f => `  ${f.name}: ${mapFieldTypeToTS(f.type)};`).join('\n')}
  createdAt: string;
  updatedAt: string;
}

export const handler: Handlers = {
  // Get single ${nameLower}
  async GET(_req, ctx) {
    const id = ctx.params.id;
    const item = await get<${name}>(["${plural}", id]);

    if (!item) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(item), {
      headers: { "Content-Type": "application/json" },
    });
  },

  // Update ${nameLower}
  async PUT(req, ctx) {
    const id = ctx.params.id;
    const existing = await get<${name}>(["${plural}", id]);

    if (!existing) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const updated: ${name} = {
      ...existing,
      ...body,
      id,
      updatedAt: new Date().toISOString(),
    };

    await set(["${plural}", id], updated);

    return new Response(JSON.stringify(updated), {
      headers: { "Content-Type": "application/json" },
    });
  },

  // Delete ${nameLower}
  async DELETE(_req, ctx) {
    const id = ctx.params.id;
    await del(["${plural}", id]);

    return new Response(null, { status: 204 });
  },
};
