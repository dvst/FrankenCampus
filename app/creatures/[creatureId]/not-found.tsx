import Link from "next/link";

export default function CreatureNotFound() {
  return (
    <>
      <h1>Creature not found</h1>
      <p>This creature escaped the lab, or never existed.</p>
      <Link href="/">Back to home</Link>
    </>
  );
}
