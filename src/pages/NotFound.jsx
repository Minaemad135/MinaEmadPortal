import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="page-migration">
      <h1>Page not found</h1>
      <p>
        There is nothing at this address. <Link to="/">Go home</Link>.
      </p>
    </section>
  );
}
