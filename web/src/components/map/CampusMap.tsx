import { useEffect, useRef, useState, type ReactNode } from "react";

// 2D 캠퍼스 지도: 3D와 같은 OSM 데이터(public/data)를 위에서 본 SVG로 그림.
// 지도 좌표 = 3D 장면 좌표(m, x 동쪽·z 남쪽)라 spots.ts 위치를 변환 없이 찍음. 위경도는 toXZ/toLatLng
const PX = 2; // 1m = 2px
const BASE = import.meta.env.BASE_URL + "data/";

type XZ = [number, number];
export type CampusData = {
  w: number;
  h: number;
  buildings: { id: string; name?: string; footprint: XZ[] }[];
  paths: { id: number; kind: string; points: XZ[] }[];
};
const ROAD = new Set(["primary", "secondary", "tertiary", "residential", "unclassified", "service"]);

/** 지도 위 (x, z) 지점의 px 위치 */
export type Pos = (x: number, z: number) => { left: number; top: number };

type Props = {
  focus: { x: number; z: number }; // 처음 화면 가운데
  children?: (pos: Pos) => ReactNode;
  onScroll?: (center: { x: number; z: number }) => void; // 화면 가운데 지점 (명소 제보 핀)
  className?: string;
};

/** 지도 데이터 (한 번 받아 두고 같이 씀) */
let cache: Promise<CampusData> | null = null;
export function useCampusData() {
  const [data, setData] = useState<CampusData | null>(null);
  useEffect(() => {
    const get = (f: string) => fetch(BASE + f).then((r) => r.json());
    cache ??= Promise.all([get("meta.json"), get("buildings.json"), get("paths.json")]).then(
      ([meta, buildings, paths]) => ({ w: meta.sizeX, h: meta.sizeZ, buildings, paths }),
    );
    cache.then(setData);
  }, []);
  return data;
}

const pts = (p: XZ[]) => p.map(([x, z]) => `${x},${z}`).join(" ");
const mid = (fp: XZ[]) => fp.reduce(([a, b], [x, z]) => [a + x / fp.length, b + z / fp.length], [0, 0]);

/** 길·건물·건물 이름 (viewBox 단위 = m) */
export function CampusShapes({ data, labels = true }: { data: CampusData; labels?: boolean }) {
  return (
    <>
      {data.paths.map((p) => (
        <polyline
          key={p.id}
          points={pts(p.points)}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={ROAD.has(p.kind) ? 7 : 2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {data.buildings.map((b) => (
        <polygon key={b.id} points={pts(b.footprint)} fill="#DCE3EF" stroke="#9EACC8" strokeWidth={0.8} />
      ))}
      {labels &&
        data.buildings
          .filter((b) => b.name)
          .map((b) => {
            const [x, z] = mid(b.footprint);
            return (
              <text key={b.id} x={x} y={z} textAnchor="middle" dominantBaseline="middle" fontSize={6.5} fill="#4B4A55" fontWeight={500}>
                {b.name}
              </text>
            );
          })}
    </>
  );
}

export default function CampusMap({ focus, children, onScroll, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const data = useCampusData();

  const pos: Pos = (x, z) => ({ left: (x + (data?.w ?? 0) / 2) * PX, top: (z + (data?.h ?? 0) / 2) * PX });
  const center = () => {
    const el = box.current!;
    return { x: (el.scrollLeft + el.clientWidth / 2) / PX - data!.w / 2, z: (el.scrollTop + el.clientHeight / 2) / PX - data!.h / 2 };
  };

  // 데이터가 오면, 그리고 focus가 바뀌면 그 지점을 가운데로
  useEffect(() => {
    const el = box.current;
    if (!data || !el) return;
    const p = pos(focus.x, focus.z);
    el.scrollTo({ left: p.left - el.clientWidth / 2, top: p.top - el.clientHeight / 2 });
    onScroll?.(center());
  }, [data, focus]); // 같은 곳이라도 새 객체면 다시 가운데로

  if (!data) return <div className={`bg-[#EAF2E6] ${className}`} aria-busy="true" />;

  return (
    <div
      ref={box}
      onScroll={onScroll && (() => onScroll(center()))}
      // 마우스로 끌어서 지도 옮기기 (터치는 원래 스크롤로 움직임)
      onPointerDown={(e) => { if (e.pointerType === "mouse" && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, moved: false }; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !box.current) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 4) return;
        if (!d.moved) box.current.setPointerCapture(e.pointerId);
        d.moved = true;
        box.current.scrollBy(-dx, -dy);
        d.x = e.clientX;
        d.y = e.clientY;
      }}
      onPointerUp={() => { if (!drag.current?.moved) drag.current = null; }}
      onClickCapture={(e) => { if (drag.current?.moved) e.stopPropagation(); drag.current = null; }}
      className={`cursor-grab overflow-auto overscroll-contain bg-[#EAF2E6] select-none [scrollbar-width:none] active:cursor-grabbing ${className}`}
    >
      <div className="relative" style={{ width: data.w * PX, height: data.h * PX }}>
        <svg
          viewBox={`${-data.w / 2} ${-data.h / 2} ${data.w} ${data.h}`}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label="국민대학교 캠퍼스 지도"
        >
          <CampusShapes data={data} />
        </svg>
        {children?.(pos)}
      </div>
      <p className="pointer-events-none sticky bottom-1 left-1 w-fit rounded bg-white/70 px-1 text-[9px] text-[#6B625C]">
        © OpenStreetMap contributors
      </p>
    </div>
  );
}
