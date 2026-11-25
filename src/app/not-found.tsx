import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-400">404</p>
      <h1 className="mt-2 text-3xl font-bold">Page not found</h1>
      <p className="mt-3 text-zinc-700 dark:text-zinc-300">
        This page does not exist, or you do not have access to it.
      </p>
      <Link href="/projects" className="btn-primary mt-6">
        Back to projects
      </Link>
    </div>
  );
}
