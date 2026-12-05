import { useEffect } from "react";

const TARGET = "/spending-page";

export default function Block() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("page")) return; // stay put in the Softr preview
    const t = setTimeout(() => window.location.replace(TARGET), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="container" style={{ background: "#F7F6F2" }}>
      <div className="content py-16 text-center" style={{ color: "#1F2421" }}>
        <h1 className="text-2xl font-bold">This page has been removed</h1>
        <p className="mt-3 text-[15px]" style={{ color: "#5C6660" }}>Government spending is on the Tax and Spending page.</p>
        <a href={TARGET} className="mt-6 inline-block rounded-full px-5 py-3 text-sm font-semibold text-white" style={{ background: "#0B5D3B" }}>Go to Tax and Spending</a>
      </div>
    </div>
  );
}
