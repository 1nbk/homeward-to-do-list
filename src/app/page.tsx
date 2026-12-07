import { ThemeToggle } from "@/components/ThemeToggle";
import { TodoApp } from "@/components/TodoApp";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">To-Do</h1>
          <p className="mt-1 text-sm text-muted">
            Saved in this browser. No account needed.
          </p>
        </div>
        <ThemeToggle />
      </header>
      <TodoApp />
    </main>
  );
}
