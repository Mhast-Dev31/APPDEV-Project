import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  BookmarkCheck,
  Clock,
  Layers,
  Sparkles,
} from "lucide-react";
import AdminOnly from "@/app/components/home/AdminOnly";
import BookRecommendations from "@/app/components/home/BookRecommendations";
import CatalogPreview from "@/app/components/home/CatalogPreview";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const IMPROVEMENTS = [
  {
    icon: Layers,
    title: "Unified Works & Editions",
    description:
      "Eliminates duplicate search clutter by grouping editions under one work record with live lending availability.",
  },
  {
    icon: Clock,
    title: "Streamlined Borrowing & Returns",
    description:
      "Clear 14-day borrow, waitlist queue, and one-click return actions replace multi-step legacy popups.",
  },
  {
    icon: BellRing,
    title: "Smart Waitlist Auto-Promotion",
    description:
      "Automatically checks out returned copies to the next queued patron and delivers instant unread alerts.",
  },
  {
    icon: BookmarkCheck,
    title: "Personal Reading Log & Progress",
    description:
      "Track Want to Read, Currently Reading, and Already Read shelves with page progress and personal notes.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6 sm:py-16">
      <section className="space-y-6">
        <Badge variant="secondary" className="gap-1.5">
          <Sparkles className="size-3" />
          Legacy System Redesign · OpenLibrary.org
        </Badge>

        <div className="max-w-3xl space-y-4">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            A cleaner, faster library catalog and smart borrowing experience.
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            Modernizing book discovery, unified edition availability, personal
            reading logs, and automated waitlist promotion with Next.js and Laravel.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/#catalog"
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            Explore Catalog
            <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/my-books"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            My Books & Alerts
          </Link>
          <AdminOnly>
            <Link
              href="/manage"
              className={buttonVariants({ variant: "ghost", size: "lg" })}
            >
              Manage Catalog
            </Link>
          </AdminOnly>
        </div>
      </section>

      <Separator />

      <section id="features" className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">
            Key Legacy Improvements
          </h2>
          <p className="text-sm text-muted-foreground">
            Directly resolving OpenLibrary.org UX friction around editions,
            borrowing queues, and scattered reading shelves.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {IMPROVEMENTS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader>
                  <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-muted">
                    <Icon className="size-4 text-foreground" />
                  </div>
                  <CardTitle>{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <Separator />

      <section id="recommendations" className="space-y-6">
        <BookRecommendations />
      </section>

      <Separator />

      <section id="catalog" className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight">
              Library Catalog
            </h2>
            <p className="text-sm text-muted-foreground">
              Search unified works, filter by instant availability or subject, and
              borrow or join a smart waitlist.
            </p>
          </div>
          <AdminOnly>
            <Link
              href="/manage"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Import from OpenLibrary.org
            </Link>
          </AdminOnly>
        </div>

        <CatalogPreview />
      </section>
    </div>
  );
}
