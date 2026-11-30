const panel = [["CRACK_BROKEN_PANEL", "Crack / Broken Panel"], ["SURFACE_FLATNESS", "Surface Flatness"], ["CHIPPED_EDGES", "Chipped Edges"], ["POROUS_SURFACE", "Porous Surface"], ["STAINED_SURFACE", "Stained Surface"]];
const accessory = [["TOO_COARSE", "Too Coarse"], ["NOT_STICKY", "Not Sticky"], ["SLOW_SETTING", "Slow Setting"], ["OTHERS", "Others"]];
export const brokenProductReasons = category => category === "ACCESSORY" ? accessory : panel;
