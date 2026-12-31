import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';
import { emptyAttachment, type QuestionAttachment } from '../quiz/attachment';

export type StudyMedia =
  | { kind: 'none' }
  | { kind: 'image'; file: string }
  | {
      kind: 'solid';
      file: string;
      shapeId: string;
      params: Record<string, number>;
      display: 'static' | 'rotatable';
      visibleLabels: string[];
    };

const none = (): StudyMedia => ({ kind: 'none' });
const image = (file: string): StudyMedia => ({ kind: 'image', file });
const solid = (
  file: string,
  shapeId: string,
  params: Record<string, number> = {},
  labels: string[] = [],
): StudyMedia => ({
  kind: 'solid',
  file,
  shapeId,
  params,
  display: 'static',
  visibleLabels: labels,
});
const interactive = (
  file: string,
  shapeId: string,
  params: Record<string, number> = {},
  labels: string[] = [],
): StudyMedia => ({
  kind: 'solid',
  file,
  shapeId,
  params,
  display: 'rotatable',
  visibleLabels: labels,
});

export const STUDY_MEDIA: Record<string, StudyMedia[]> = {
  'المستقيمات والمستويات في الفراغ والعلاقة بينهما': [
    interactive('quiz-parallel-lines.png', 'parallelLines'),
    image('quiz-intersecting-lines.png'),
    solid('quiz-parallel-planes.png', 'parallelPlanes'),
    interactive('quiz-intersecting-planes.png', 'intersectingPlanes'),
    image('quiz-line-in-plane.png'),
    interactive('quiz-dihedral.png', 'dihedral', { angle: 60 }),
    solid('quiz-perpendicular-lines.png', 'perpendicularLines'),
    interactive('quiz-skew-lines.png', 'skewLines'),
    image('quiz-line-parallel-plane.png'),
    none(),
    solid('quiz-dihedral.png', 'dihedral', { angle: 60 }),
    solid('quiz-intersecting-planes.png', 'intersectingPlanes'),
    image('quiz-line-cuts-plane.png'),
    image('quiz-cube-skew.png'),
    none(),
    none(),
    interactive('quiz-perpendicular-lines.png', 'perpendicularLines'),
    none(),
    solid('quiz-skew-lines.png', 'skewLines'),
    none(),
  ],
  'الهرم الثلاثي والرباعي: المساحة الجانبية والكلية والحجم': [
    image('quiz-square-base.png'),
    image('quiz-triangle-base.png'),
    none(),
    none(),
    solid('quiz-square-pyramid.png', 'squarePyramid', { side: 6, height: 4 }, [
      'base',
    ]),
    interactive(
      'quiz-pyramid-labeled.png',
      'squarePyramid',
      { side: 6, height: 4 },
      ['height', 'base'],
    ),
    none(),
    solid('quiz-pyramid-labeled.png', 'squarePyramid', { side: 6, height: 4 }, [
      'height',
      'base',
    ]),
    image('quiz-square-pyramid.png'),
    interactive(
      'quiz-pyramid-labeled.png',
      'squarePyramid',
      { side: 6, height: 4 },
      ['height'],
    ),
    image('quiz-triangle-base.png'),
    interactive(
      'quiz-triangular-pyramid.png',
      'triangularPyramid',
      { side: 6, height: 6 },
      ['base'],
    ),
    none(),
    none(),
    solid('quiz-square-pyramid.png', 'squarePyramid', { side: 6, height: 4 }),
    image('quiz-pyramid-labeled.png'),
    interactive(
      'quiz-square-pyramid.png',
      'squarePyramid',
      { side: 6, height: 4 },
      ['base', 'height'],
    ),
    solid('quiz-triangular-pyramid.png', 'triangularPyramid', {
      side: 6,
      height: 6,
    }),
    solid(
      'quiz-triangular-pyramid.png',
      'triangularPyramid',
      { side: 6, height: 6 },
      ['base'],
    ),
    interactive(
      'quiz-pyramid-labeled.png',
      'squarePyramid',
      { side: 6, height: 4 },
      ['base'],
    ),
  ],
  'المنشور الثلاثي والرباعي: المساحة الجانبية والكلية والحجم': [
    image('quiz-square-prism.png'),
    image('quiz-triangular-prism.png'),
    none(),
    none(),
    solid('quiz-square-prism.png', 'squarePrism', { side: 4, height: 6 }, [
      'base',
    ]),
    interactive(
      'quiz-prism-labeled.png',
      'squarePrism',
      { side: 4, height: 6 },
      ['height', 'base'],
    ),
    none(),
    solid('quiz-prism-labeled.png', 'squarePrism', { side: 4, height: 6 }, [
      'height',
    ]),
    image('quiz-square-prism.png'),
    interactive(
      'quiz-triangular-prism.png',
      'triangularPrism',
      { side: 4, height: 6 },
      ['base'],
    ),
    image('quiz-triangular-prism.png'),
    interactive(
      'quiz-prism-labeled.png',
      'squarePrism',
      { side: 4, height: 6 },
      ['height', 'base'],
    ),
    none(),
    none(),
    solid('quiz-square-prism.png', 'squarePrism', { side: 4, height: 6 }),
    image('quiz-prism-labeled.png'),
    interactive(
      'quiz-square-prism.png',
      'squarePrism',
      { side: 4, height: 6 },
      ['base', 'height'],
    ),
    solid('quiz-triangular-prism.png', 'triangularPrism', {
      side: 4,
      height: 6,
    }),
    solid(
      'quiz-triangular-prism.png',
      'triangularPrism',
      { side: 4, height: 6 },
      ['base'],
    ),
    interactive(
      'quiz-prism-labeled.png',
      'squarePrism',
      { side: 4, height: 6 },
      ['base'],
    ),
  ],
  'المخروط: المساحة الجانبية والكلية والحجم': [
    image('quiz-circle-base.png'),
    image('quiz-cone-labeled.png'),
    none(),
    none(),
    solid('quiz-cone.png', 'cone', { radius: 3, height: 4 }, ['base']),
    interactive('quiz-cone-labeled.png', 'cone', { radius: 3, height: 4 }, [
      'radius',
      'base',
    ]),
    none(),
    solid('quiz-cone-labeled.png', 'cone', { radius: 3, height: 4 }, [
      'height',
      'radius',
      'slant',
    ]),
    image('quiz-cone.png'),
    interactive('quiz-cone.png', 'cone', { radius: 3, height: 4 }, [
      'height',
      'radius',
    ]),
    image('quiz-cone-labeled.png'),
    interactive('quiz-cone-labeled.png', 'cone', { radius: 3, height: 4 }, [
      'slant',
    ]),
    none(),
    none(),
    solid('quiz-cone.png', 'cone', { radius: 3, height: 4 }),
    image('quiz-cone-labeled.png'),
    interactive('quiz-cone.png', 'cone', { radius: 3, height: 4 }, [
      'radius',
      'height',
    ]),
    solid('quiz-cone-labeled.png', 'cone', { radius: 3, height: 4 }, [
      'slant',
      'radius',
    ]),
    solid('quiz-cone.png', 'cone', { radius: 3, height: 4 }, ['base']),
    interactive('quiz-cone-labeled.png', 'cone', { radius: 6, height: 8 }, [
      'height',
      'radius',
      'slant',
    ]),
  ],
};

export function attachmentFromMedia(media?: StudyMedia): QuestionAttachment {
  if (!media || media.kind === 'none') {
    return emptyAttachment();
  }
  if (media.kind === 'image') {
    return { ...emptyAttachment(), kind: 'image', imagePath: media.file };
  }
  return {
    kind: 'solid',
    imagePath: '',
    snapshotPath: media.file,
    shapeId: media.shapeId,
    params: media.params,
    display: media.display,
    visibleLabels: media.visibleLabels,
  };
}

export function studyAssetsDir() {
  return join(process.cwd(), 'seed-assets', 'quiz');
}

export function copyStudyQuizAssets(
  uploadsDir = join(process.cwd(), 'uploads'),
) {
  const source = studyAssetsDir();
  if (!existsSync(source)) {
    return;
  }
  mkdirSync(uploadsDir, { recursive: true });
  for (const file of readdirSync(source)) {
    if (!file.endsWith('.png')) {
      continue;
    }
    copyFileSync(join(source, file), join(uploadsDir, file));
  }
}
