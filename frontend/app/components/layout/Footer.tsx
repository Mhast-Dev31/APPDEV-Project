import { BookOpen } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function Footer() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <BookOpen className="size-4 text-muted-foreground" />
          <span>OpenLibrary Redesign</span>
        </div>

        <Separator className="sm:hidden" />

        <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:text-right">
          <p>© 2026 OpenLibrary Redesign. Legacy System Modernization Project.</p>
          <p>Built with Next.js, TypeScript, shadcn/ui, and Laravel Sanctum.</p>
        </div>
      </div>
    </footer>
  );
}
