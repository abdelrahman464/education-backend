export type AttachmentKind = 'none' | 'image' | 'solid';
export type SolidDisplay = 'static' | 'rotatable';

export type QuestionAttachment = {
  kind: AttachmentKind;
  imagePath: string;
  snapshotPath: string;
  shapeId: string;
  params: Record<string, number>;
  display: SolidDisplay;
  visibleLabels: string[];
};

export function emptyAttachment(): QuestionAttachment {
  return {
    kind: 'none',
    imagePath: '',
    snapshotPath: '',
    shapeId: '',
    params: {},
    display: 'static',
    visibleLabels: [],
  };
}

export function normalizeAttachment(
  input?: Partial<QuestionAttachment> | null,
): QuestionAttachment {
  const kind =
    input?.kind === 'image' || input?.kind === 'solid' ? input.kind : 'none';
  return {
    kind,
    imagePath: input?.imagePath?.trim() ?? '',
    snapshotPath: input?.snapshotPath?.trim() ?? '',
    shapeId: input?.shapeId?.trim() ?? '',
    params: input?.params ?? {},
    display: input?.display === 'rotatable' ? 'rotatable' : 'static',
    visibleLabels: Array.isArray(input?.visibleLabels)
      ? input.visibleLabels.map((item) => String(item))
      : [],
  };
}
