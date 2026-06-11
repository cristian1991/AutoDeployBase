import type { MetaFunction } from "@remix-run/node";
import { Link } from "@remix-run/react";

export const meta: MetaFunction = () => [
  { title: "${title}" },
  { name: "description", content: "Welcome to ${title}" },
];

export default function Index() {
  return (
    <div className="flex min-h-[calc(100vh-80px)] flex-col items-center justify-center p-8">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Welcome to ${title}</h1>
        <p className="text-muted-foreground">Generated with AutoDeployBase</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-center">
${entityLinks || '        <p className="text-muted-foreground col-span-full">No entities configured yet.</p>'}
      </div>
    </div>
  );
}
