import Link from "next/link";
import {
  ArrowRight,
  BookmarkCheck,
  Clock,
  Layers,
  Sparkles,
} from "lucide-react";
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
      "Eliminates duplicate search clutter by grouping editions under a single work with instant lending availability.",
  },
  {
    icon: Clock,
    title: "Streamlined Borrowing & Waitlists",
    description:
      "Clear borrow, waitlist queue, and return actions replace confusing multi-step legacy popups.",
  },
  {
    icon: BookmarkCheck,
    title: "Accessible Reading Log",
    description:
      "Track Want to Read, Currently Reading, and Already Read statuses in one uncluttered dashboard.",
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
            A cleaner, faster library catalog and borrowing experience.
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            Built with Next.js, shadcn/ui, and Laravel Sanctum to modernize book
            discovery, unified availability tracking, and personal reading logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            Get Started
            <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/#catalog"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Browse Catalog Preview
          </Link>
        </div>
      </section>

      <Separator />

      <section id="features" className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">
            Key Legacy Improvements
          </h2>
          <p className="text-sm text-muted-foreground">
            Addressing information overload and availability confusion found in
            legacy catalog interfaces.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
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

      <section id="catalog" className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">
            Catalog Preview
          </h2>
          <p className="text-sm text-muted-foreground">
            Sample works showing grouped editions and clear borrowing status
            before connecting live library database records.
          </p>
        </div>

        <CatalogPreview />
      </section>
    </div>
  );
}
