type PlaceInfo = {
  menu: string;
  menuDescription: string;
  price: string;
  priceDescription: string;
  hours: string;
  hoursDescription: string;
};

export const placeInfoById: Partial<Record<string, PlaceInfo>> = {};
