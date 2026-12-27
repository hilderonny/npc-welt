// Figures as rows of characters, one character per pixel; '.' = transparent. The renderer replaces
// the characters by the colours of a look (app/js/render/figure.mjs). They stay templates and do
// not become tiles: every look has other colours.
//
// o outline · e eyes · s S skin · c cheek · m mouth · h H i hair · t T shirt · b belt · l L legs ·
// f F shoes · a A I hat · r ribbon · w W brim. Capital = shadow, i and I = highlight.
// "side" looks to the right; to the left it is mirrored.

const HEAD = {
  down: [
    '................',
    '.....oooooo.....',
    '...oohhhhhhoo...',
    '..ohhiihhhhhho..',
    '..ohiihhhhhhho..',
    '.ohhihhhhhhhhHo.',
    '.ohhhhhhhhhhhHo.',
    '.ohhshhssshhsHo.',
    '.ohsssssssssSHo.',
    '.osssesssesssSo.',
    '.osssesssesssSo.',
    '..ocssssssscSo..',
    '...oSssmmsSSo...',
  ],
  up: [
    '................',
    '.....oooooo.....',
    '...oohhhhhhoo...',
    '..ohhiihhhhhho..',
    '..ohiihhhhhhho..',
    '.ohhihhhhhhhhHo.',
    '.ohhhhhhhhhhhHo.',
    '.ohhhhhhhhhhhHo.',
    '.ohhhhhhhhhhHHo.',
    '.osHhhhhhhhHHso.',
    '.osHhhhhhhhHHSo.',
    '..oSHHhhhHHHSo..',
    '...oSHHHHHHSo...',
  ],
  side: [
    '................',
    '.....oooooo.....',
    '...oohhhhhhoo...',
    '..ohhiihhhhhho..',
    '..ohiihhhhhhho..',
    '.ohhihhhhhhhhho.',
    '.ohhhhhhhhhshho.',
    '.oHhhhhhhsssso..',
    '.oHhhhsshssssso.',
    '.oHHhsSshssesso.',
    '.oHHhssssssesso.',
    '..oHHssssscsso..',
    '...ooSssssmSo...',
  ],
};

// Standing and walking. From the front and behind the second step is the mirrored first one
const BODY = {
  down: [
    [
      '....oottttoo....',
      '..ootttttttToo..',
      '.ottttttttttTTo.',
      '.ottottttttoTTo.',
      '.ossobbbbbboSSo.',
      '..ooottttttToo..',
      '...ottttttTTo...',
      '...olllooLLLo...',
      '...offfooffFo...',
      '...offfooffFo...',
      '....ooo..ooo....',
    ],
    [
      '....oottttoo....',
      '..ootttttttToo..',
      '.ottttttttttTTo.',
      '.ottottttttoTTo.',
      '.ossobbbbbboSSo.',
      '..ooottttttTo...',
      '...ottttttTTo...',
      '...olllooLLLo...',
      '...offfooffFo...',
      '...offfo.ooo....',
      '....ooo.........',
    ],
  ],
  up: [
    [
      '....oottttoo....',
      '..ootttttttToo..',
      '.ottttttttttTTo.',
      '.ottottttttoTTo.',
      '.ossobbbbbboSSo.',
      '..ooottttttToo..',
      '...ottttttTTo...',
      '...olllooLLLo...',
      '...offfooffFo...',
      '...offfooffFo...',
      '....ooo..ooo....',
    ],
    [
      '....oottttoo....',
      '..ootttttttToo..',
      '.ottttttttttTTo.',
      '.ottottttttoTTo.',
      '.ossobbbbbboSSo.',
      '..ooottttttToo..',
      '...ottttttTTo...',
      '...olllooLLLo...',
      '...offfooffFo...',
      '...offfo.ooo....',
      '....ooo.........',
    ],
  ],
  side: [
    [
      '.....ootttoo....',
      '....otttttTTo...',
      '....ottoottTo...',
      '....ottottoTo...',
      '....obbottobo...',
      '....otttossoo...',
      '....ottttooTo...',
      '.....olllLLo....',
      '.....offffFo....',
      '.....offfffo....',
      '......ooooo.....',
    ],
    [
      '.....ootttoo....',
      '....otttttTTo...',
      '...otttottTTo...',
      '..osottottTTo...',
      '..osoobbbbbbo...',
      '...oottttttTo...',
      '....ottttttTo...',
      '...olllooLLLo...',
      '..offfo..offFo..',
      '..offo...offffo.',
      '...oo.....oooo..',
    ],
    [
      '.....ootttoo....',
      '....otttttTTo...',
      '....otttottTTo..',
      '....ottttottoso.',
      '....obbbbbooso..',
      '....ottttttTo...',
      '....ottttttTo...',
      '...oLLLoolllo...',
      '..oFFFo..offfo..',
      '..oFFo...offfFo.',
      '...oo.....oooo..',
    ],
  ],
};

// Laid over the head, positions from its top left corner
const allRound = (x, y, rows) => ({
  down: [{ x, y, rows }],
  up: [{ x, y, rows }],
  side: [{ x, y, rows }],
});
const PARTS = {
  long: {
    down: [
      {
        x: 1,
        y: 9,
        rows: ['ho..........oH', 'ho..........oH', 'hho........oHH', 'oo..........oo'],
      },
    ],
    up: [
      {
        x: 1,
        y: 10,
        rows: ['.ohhhhhhhhhHHo', '..ohhhhhhhHHo.', '...oHHHHHHHo..', '....ooooooo...'],
      },
    ],
    side: [{ x: 1, y: 9, rows: ['ohhh', 'ohhh', 'ohhH', '.ohH', '..oo'] }],
  },
  ears: {
    down: [
      { x: 0, y: 8, rows: ['oo..', 'oso.', '.osS'] },
      { x: 12, y: 8, rows: ['..oo', '.oSo', 'SSo.'] },
    ],
    up: [
      { x: 0, y: 8, rows: ['oo..', 'oso.', '.osS'] },
      { x: 12, y: 8, rows: ['..oo', '.oSo', 'SSo.'] },
    ],
    side: [{ x: 2, y: 7, rows: ['.oo...', 'osSo..', '.osSo.', '..oo..'] }],
  },
  beard: {
    down: [
      { x: 3, y: 10, rows: ['h........H', 'hhhhhhhhhH', '.hhhmmhhH.', '..hhhHH...', '...oooo...'] },
    ],
    up: [],
    side: [{ x: 7, y: 11, rows: ['hhh...', 'hhhhhh', '.hhhhH', '..ooo.'] }],
  },
  band: allRound(0, 5, ['.oIIaaaaaaaaAAo.', '.oaaaaaaaaaaaAo.']),
  straw: allRound(0, 0, [
    '.....oooooo.....',
    '....oIIaaaAo....',
    '...oIIaaaaaAo...',
    '...orrrrrrrro...',
    '.oooaaaaaaaAooo.',
    'oIIIaaaaaaaaaAAo',
    '.oooooooooooooo.',
  ]),
  pointed: allRound(0, -3, [
    '.........oo.....',
    '........oaAo....',
    '.......oIaAo....',
    '......oIaaAo....',
    '.....oIIaaAAo...',
    '....oIIaaaaAo...',
    '...oIIaaaaaaAo..',
    '..owwwwwwwwwWWo.',
    '..oooooooooooo..',
  ]),
  hood: allRound(0, 1, [
    '.....oooooo.....',
    '...ooIIaaaaoo...',
    '..oIIIaaaaaaAo..',
    '.oIIaaaaaaaaaAo.',
    '.oIaaaaaaaaaaAo.',
    '.oIaaaaaaaaaaAo.',
    '.oaaoooooooaaAo.',
  ]),
};

export const FIGURES = {
  width: 16,
  height: 32,
  headY: 8,
  bodyY: 21,
  head: HEAD,
  body: BODY,
  parts: PARTS,
};
