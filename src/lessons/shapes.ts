export const SHAPE_IDS = [
  'squarePyramid',
  'cube',
  'cuboid',
  'triangularPrism',
  'squarePrism',
  'pentagonalPrism',
  'hexagonalPrism',
  'obliquePrism',
  'triangularPyramid',
  'pentagonalPyramid',
  'hexagonalPyramid',
  'tetrahedron',
  'obliquePyramid',
  'pyramidFrustum',
  'cylinder',
  'hollowCylinder',
  'cone',
  'coneFrustum',
  'sphere',
  'hemisphere',
  'octahedron',
  'dodecahedron',
  'icosahedron',
  'coneOnCylinder',
  'hemisphereOnCylinder',
  'revolutionRectangle',
  'revolutionTriangle',
  'revolutionSemicircle',
  'parallelLines',
  'intersectingLines',
  'skewLines',
  'perpendicularLines',
  'parallelPlanes',
  'intersectingPlanes',
  'dihedral',
] as const;

export type ShapeId = (typeof SHAPE_IDS)[number];

export function isShapeId(value: string): value is ShapeId {
  return (SHAPE_IDS as readonly string[]).includes(value);
}

export function normalizeParams(params: Record<string, number>) {
  const next: Record<string, number> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      next[key] = numeric;
    }
  }
  return next;
}
