type PlaceInfo = {
  menu: string;
  menuDescription: string;
  price: string;
  priceDescription: string;
  hours: string;
  hoursDescription: string;
};

export const placeInfoById: Partial<Record<string, PlaceInfo>> = {
  "1": {
    menu: "파스타",
    menuDescription: "친구와 함께",
    price: "만원대",
    priceDescription: "든든한 한 끼",
    hours: "11:00–21:00",
    hoursDescription: "목업 기준",
  },
  "2": {
    menu: "제육볶음",
    menuDescription: "+ 부대찌개",
    price: "저렴",
    priceDescription: "학생 가성비",
    hours: "11:00–22:00",
    hoursDescription: "목업 기준",
  },
  "3": {
    menu: "국물떡볶이",
    menuDescription: "+ 어묵튀김 듬뿍",
    price: "저렴",
    priceDescription: "학생 가성비",
    hours: "10:00–21:00",
    hoursDescription: "일요일 휴무 (예시)",
  },
  "4": {
    menu: "아침 학식",
    menuDescription: "든든한 아침",
    price: "1,000원",
    priceDescription: "학생 가성비",
    hours: "08:00–10:00",
    hoursDescription: "목업 기준",
  },
  "5": {
    menu: "시장 간식",
    menuDescription: "떡볶이 · 분식",
    price: "저렴",
    priceDescription: "시장 가성비",
    hours: "점포별 상이",
    hoursDescription: "방문 전 확인",
  },
};
