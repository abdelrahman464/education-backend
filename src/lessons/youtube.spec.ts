import { extractYoutubeId } from './youtube';

describe('extractYoutubeId', () => {
  it('reads common YouTube URL forms', () => {
    expect(
      extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    ).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
  });

  it('rejects non-YouTube links', () => {
    expect(extractYoutubeId('https://example.com/video')).toBeNull();
  });
});
