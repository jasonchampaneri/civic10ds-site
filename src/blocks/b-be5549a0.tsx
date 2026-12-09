import { useTextSetting } from "@/lib/editable-settings";

export default function Block() {
  const title = useTextSetting({
    name: "title",
    label: "Page title",
    initialValue: "Page title",
    required: true,
  });

  const description = useTextSetting({
    name: "description",
    label: "Description",
    initialValue: "",
  });

  return (
    <div className="container pt-8 pb-2 md:pt-10 bg-background">
      <div className="content">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--c-ink)" }}>
          <span className="inline-block h-[3px] w-5 rounded" style={{ background: "var(--c-s3)" }} />
          Business
        </div>
        <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground md:text-4xl">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-base text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  );
}
