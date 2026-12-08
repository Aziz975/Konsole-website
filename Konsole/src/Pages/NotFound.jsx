import { Link } from "react-router-dom";

// Real "not found" page instead of silently redirecting to the home page
// (redirects make Google treat broken links as duplicate home pages).
export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center bg-[#0b0f10] px-6 py-24 text-center text-white">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#ffd21c]">404</p>
      <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">This page doesn't exist</h1>
      <p className="mt-4 max-w-md text-[#b8babb]">
        The link may be old or mistyped. Explore our services or read the latest from the Konsole blog.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="rounded-full bg-white px-6 py-3 font-semibold text-[#111516]">Go to home</Link>
        <Link to="/blogs" className="rounded-full border border-white/30 px-6 py-3 font-semibold">Read the blog</Link>
        <Link to="/contact" className="rounded-full border border-white/30 px-6 py-3 font-semibold">Contact us</Link>
      </div>
    </main>
  );
}
