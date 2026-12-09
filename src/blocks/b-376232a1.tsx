import { useEffect } from "react";

const TARGET = "/small-boat-channel-crossings#every-week";

export default function Block() {
  useEffect(() => {
    const t = setTimeout(() => window.location.replace(TARGET), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="container" style={{ background: "var(--c-bg)" }}>
      <div className="content py-16 text-center" style={{ color: "var(--c-ink)" }}>
        <h1 className="text-2xl font-bold">The weekly figures have moved</h1>
        <p className="mt-3 text-[15px]" style={{ color: "var(--c-muted)" }}>
          Every week since 2018 is now on the Small Boat Crossings page.
        </p>
        <a href={TARGET} className="mt-6 inline-block rounded-full px-5 py-3 text-sm font-semibold text-white" style={{ background: "var(--c-ink)" }}>
          Go to every week since 2018
        </a>
      </div>
    </div>
  );
}
