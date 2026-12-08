"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface BookCoverProps {
  src: string | null;
  title: string;
  className?: string;
}

/**
 * Displays a book cover image with a clean fallback placeholder if missing or unreachable.
 */
export default function BookCover({ src, title, className }: BookCoverProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-lg border bg-muted/60 p-4 text-center text-muted-foreground",
          className
        )}
      >
        <BookOpen className="size-8" />
        <span className="line-clamp-2 text-xs font-medium">{title}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border bg-muted/40",
        className
      )}
    >
      <Image
        src={src}
        alt={`Cover of ${title}`}
        fill
        unoptimized
        sizes="(max-width: 768px) 100vw, 240px"
        className="object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
