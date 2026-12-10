import { ButtonLink } from '../components/ui.jsx';

export default function NotFoundPage() {
  return (
    <section className="ot-container py-16">
      <h1 className="section-title">Page unavailable</h1>
      <ButtonLink className="mt-5" to="/">Return home</ButtonLink>
    </section>
  );
}
