import catPin from "../assets/images/pins/cat-pin.png";
import printerPin from "../assets/images/pins/printer-pin.png";
import palettePin from "../assets/images/pins/palette-pin.png";
import datePin from "../assets/images/pins/date-pin.png";
import foodPin from "../assets/images/pins/food-pin.png";
import type { PlaceCategory } from "../types/place";

export const pinImages = {
  cat: catPin,
  printer: printerPin,
  palette: palettePin,
  date: datePin,
  food: foodPin,
};

export const placePins: Partial<Record<PlaceCategory, string>> = {
  food: pinImages.food,
  date: pinImages.date,
  cat: pinImages.cat,
  solo: pinImages.food,
};
