import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

/** Branded 404 page, shown for any route that doesn't exist. */
export default function NotFound() {
  return (
    <section className="py-28">
      <Container className="max-w-xl text-center">
        <p className="eyebrow text-mute">Error 404</p>
        <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">Page not found</h1>
        <p className="mx-auto mt-5 max-w-sm text-base leading-relaxed text-mute">
          The page you&apos;re looking for doesn&apos;t exist or has moved. Let&apos;s get you back to the game.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Button href="/">Back to home</Button>
          <Button href="/jerseys" variant="secondary">
            Shop jerseys
          </Button>
        </div>
      </Container>
    </section>
  );
}
