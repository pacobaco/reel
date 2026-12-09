import Link from "next/link";

export default function NotFound() {
  return (
    <main className="tune">
      <h1>Not found</h1>
      <p>
        That tune isn&apos;t in the book. <Link href="/">See all tunes</Link>.
      </p>
    </main>
  );
}
