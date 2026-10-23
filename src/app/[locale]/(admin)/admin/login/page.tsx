import { Container } from "@/components/ui/Container";
import { LoginForm } from "@/components/admin/LoginForm";

export const dynamic = "force-dynamic";

export const metadata = { title: "Admin — Sign in" };

export default function AdminLoginPage() {
  return (
    <section className="flex min-h-[70vh] items-center py-16">
      <Container className="max-w-md">
        <p className="eyebrow mb-3 text-mute">K0bra admin</p>
        <h1 className="display text-4xl text-ink">Sign in</h1>
        <p className="mt-3 text-sm text-mute">Manage products and orders.</p>
        <div className="mt-8">
          <LoginForm />
        </div>
      </Container>
    </section>
  );
}
