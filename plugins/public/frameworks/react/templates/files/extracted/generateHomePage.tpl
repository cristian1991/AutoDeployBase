import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div className="flex min-h-[calc(100vh-80px)] flex-col items-center justify-center p-8">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Welcome to ${title}</h1>
        <p className="text-muted-foreground">Generated with AutoDeployBase</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-center">
${entityLinks}
      </div>
    </div>
  );
}
