# 건물별 모델

파일 이름: `<way|relation>-<OSM id>-<영문 이름>.tsx` (예: `way-123456-bonbugwan.tsx`).
파일만 추가하면 `../Buildings.tsx`가 자동으로 그 건물을 이 컴포넌트로 바꿔 그립니다.

```tsx
import { Mass, Entrance, edgesByLength, type Building } from '../kit'
export const meta = { height: 28 } // 선택: 충돌체 높이
export default function Bonbugwan({ b }: { b: Building }) {
  const front = edgesByLength(b.footprint)[0]
  return (
    <group>
      <Mass footprint={b.footprint} top={28} facade={{ wall: '#d8d2c4' }} />
      <Entrance footprint={b.footprint} edgeIndex={front} />
    </group>
  )
}
```
