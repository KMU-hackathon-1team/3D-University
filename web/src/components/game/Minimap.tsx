import { CampusShapes, useCampusData } from "../map/CampusMap";
import { SPOTS } from "../../constants/spots";
import type { Pin } from "../../api";

const R = 70; // 미니맵 반경(m)

/** G2 미니맵: 2D 캠퍼스 지도를 내 위치 중심으로 (북쪽 위) */
export default function Minimap({ x, z, near, pins = [] }: { x: number; z: number; near?: string; pins?: Pin[] }) {
  const data = useCampusData();
  return (
    <div
      className="absolute top-4 left-4 z-20 h-24 w-24 overflow-hidden rounded-full border-[3px] border-white bg-[#EAF2E6] shadow-md"
      role="img"
      aria-label="미니맵"
    >
      {data && (
        <svg viewBox={`${x - R} ${z - R} ${2 * R} ${2 * R}`} className="h-full w-full">
          <CampusShapes data={data} labels={false} />
          {Object.entries(SPOTS).map(([id, s]) => (
            <circle key={id} cx={s.x} cy={s.z} r={id === near ? 6 : 4} fill="#39D65A" stroke="#fff" strokeWidth={1.5} />
          ))}
          {pins.map((p) => (
            <circle key={p.id} cx={p.x} cy={p.z} r={3.5} fill="#F5A524" stroke="#fff" strokeWidth={1.5} />
          ))}
          <circle cx={x} cy={z} r={5} fill="#3B82F6" stroke="#fff" strokeWidth={2} />
        </svg>
      )}
    </div>
  );
}
