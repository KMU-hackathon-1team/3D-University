import { MapPin } from "lucide-react";
import CampusMap from "../map/CampusMap";

type XZ = { x: number; z: number };

/** 지도를 움직여 가운데 핀 자리를 고름 (관리 페이지용) */
export default function MapPick({ focus, onChange, label }: { focus: XZ; onChange: (c: XZ) => void; label: string }) {
  return (
    <section aria-label="위치 선택" className="relative flex h-64 items-center justify-center overflow-hidden rounded-2xl">
      <CampusMap focus={focus} onScroll={onChange} className="absolute inset-0" />
      <MapPin size={36} className="pointer-events-none relative -translate-y-1/2 text-[#39D65A]" aria-hidden="true" />
      <span aria-live="polite" className="pointer-events-none absolute bottom-3 rounded-full bg-white/90 px-4 py-2 text-xs">
        {label}
      </span>
    </section>
  );
}
