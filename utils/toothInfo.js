// FDI (ISO 3950) two-digit tooth numbering helpers.
// Quadrant 1 = Upper Right, 2 = Upper Left, 3 = Lower Left, 4 = Lower Right.

const QUADRANTS = {
  1: "Upper Right",
  2: "Upper Left",
  3: "Lower Left",
  4: "Lower Right",
};

const POSITIONS = {
  1: "Central Incisor",
  2: "Lateral Incisor",
  3: "Canine",
  4: "First Premolar",
  5: "Second Premolar",
  6: "First Molar",
  7: "Second Molar",
  8: "Third Molar (Wisdom)",
};

const UPPER_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11];
const UPPER_LEFT = [21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_LEFT = [31, 32, 33, 34, 35, 36, 37, 38];
const LOWER_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41];

const VALID_TEETH = [...UPPER_RIGHT, ...UPPER_LEFT, ...LOWER_LEFT, ...LOWER_RIGHT];

function isValidTooth(toothNumber) {
  return VALID_TEETH.includes(Number(toothNumber));
}

function getToothName(toothNumber) {
  const n = Number(toothNumber);
  const quadrant = Math.floor(n / 10);
  const position = n % 10;
  if (!QUADRANTS[quadrant] || !POSITIONS[position]) return `Tooth ${n}`;
  return `${QUADRANTS[quadrant]} ${POSITIONS[position]}`;
}

module.exports = {
  VALID_TEETH,
  UPPER_RIGHT,
  UPPER_LEFT,
  LOWER_LEFT,
  LOWER_RIGHT,
  isValidTooth,
  getToothName,
};
