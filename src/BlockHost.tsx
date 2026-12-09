import { Component, type ReactNode } from "react";
import { BlockData } from "@/lib/datasource";
import { BlockSettings } from "@/lib/editable-settings";
import "@/lib/theme";

type Meta = { settings: { name: string; value: any }[]; dataSources: { id: string; resourceIdentifier: { sheet?: string } }[] };

class Boundary extends Component<{ name: string; children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error("Block " + this.props.name + " failed:", err); }
  render() { return this.state.err ? <div className="container"><p className="content py-6 text-sm text-[var(--c-muted)]">This section could not be shown. Please refresh the page.</p></div> : this.props.children; }
}

/** One Softr block: its data sources and settings, as they were in Softr. */
export function BlockHost({ name, meta, Block }: { name: string; meta: Meta; Block: () => ReactNode }) {
  const data: Record<string, string> = {};
  meta.dataSources.forEach((d) => { if (d.resourceIdentifier.sheet) data[d.id] = d.resourceIdentifier.sheet; });
  const settings: Record<string, any> = {};
  meta.settings.forEach((s) => { settings[s.name] = s.value; });
  return (
    <Boundary name={name}>
      <BlockData.Provider value={data}><BlockSettings.Provider value={settings}><section data-block={name}><Block /></section></BlockSettings.Provider></BlockData.Provider>
    </Boundary>
  );
}
