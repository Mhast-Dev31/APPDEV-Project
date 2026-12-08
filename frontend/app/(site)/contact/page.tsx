"use client";

import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { submitContactInquiry } from "@/lib/api";

const CONTACT_DETAILS = [
  {
    icon: Mail,
    title: "Library Support Email",
    value: "support@openlibrary-redesign.local",
    note: "Catalog updates, missing editions, and borrowing inquiries.",
  },
  {
    icon: MapPin,
    title: "Campus Desk",
    value: "CICT Reading & Digital Resource Hub",
    note: "Sorsogon State University – Bulan Campus",
  },
  {
    icon: Clock,
    title: "Service Hours",
    value: "Monday – Friday, 8:00 AM – 5:00 PM",
    note: "Online catalog & reading log access is available 24/7.",
  },
];

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    if (
      !name.trim() ||
      !email.trim() ||
      !subject.trim() ||
      !message.trim()
    ) {
      setStatus({
        type: "error",
        text: "Please complete all fields before sending your inquiry.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitContactInquiry({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      setStatus({
        type: "success",
        text: res.message,
      });
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to send inquiry right now.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6 sm:py-16">
      <section className="max-w-2xl space-y-3">
        <Badge variant="secondary" className="gap-1.5">
          <BookOpen className="size-3" />
          Patron Support & Inquiries
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Contact the Library Team
        </h1>
        <p className="text-base text-muted-foreground">
          Report duplicate catalog editions, request new digital titles, or ask
          questions about borrowing and waitlist queues.
        </p>
      </section>

      <Separator />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {CONTACT_DETAILS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader className="pb-2">
                  <div className="mb-1 flex size-8 items-center justify-center rounded-lg bg-muted">
                    <Icon className="size-4 text-foreground" />
                  </div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription className="font-medium text-foreground">
                    {item.value}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {item.note}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Send an Inquiry</CardTitle>
            <CardDescription>
              Fill out the form below to submit a catalog or borrowing support
              request.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="contact-name">Full Name</Label>
                  <Input
                    id="contact-name"
                    type="text"
                    placeholder="Juan Dela Cruz"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-email">Email Address</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="reader@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact-subject">Subject</Label>
                <Input
                  id="contact-subject"
                  type="text"
                  placeholder="Book request, edition correction, or borrow help"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact-message">Message</Label>
                <textarea
                  id="contact-message"
                  rows={5}
                  placeholder="Describe the book title, Open Library work ID, or issue you encountered..."
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30"
                />
              </div>

              {status && (
                <div
                  role="status"
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                    status.type === "error"
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {status.type === "error" ? (
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  )}
                  <span>{status.text}</span>
                </div>
              )}

              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={submitting}
              >
                <Send className="size-4" />
                {submitting ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
