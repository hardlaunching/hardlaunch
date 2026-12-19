import { PageHeader } from "../views/PageHeader";
import { BackHome } from "../views/NotFound";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <section className="page-body">
        <BackHome />
      </section>
    </>
  );
}
