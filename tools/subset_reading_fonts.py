"""Run with fonttools and brotli, passing the Google Fonts Noto Sans SC and JP variable TTFs.

Sources: google/fonts ofl/notosanssc and ofl/notosansjp. Keep their OFL notices
beside the WOFF2 files. Only public edition directories contribute glyphs.
"""
from pathlib import Path
import argparse

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]


def build(source, locale, name):
    chars = set(range(32, 127))
    for path in (ROOT / 'docs' / locale).rglob('*.md'):
        chars.update(map(ord, path.read_text(encoding='utf-8')))
    font = TTFont(source)
    options = subset.Options()
    options.hinting = False
    selection = subset.Subsetter(options)
    selection.populate(unicodes=chars)
    selection.subset(font)
    instantiateVariableFont(font, {'wght': 400}, inplace=True)
    font.flavor = 'woff2'
    font.save(ROOT / 'overrides/assets/fonts' / f'noto-sans-{name}-reading.woff2')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sc')
    parser.add_argument('jp')
    args = parser.parse_args()
    build(args.sc, 'zh', 'sc')
    build(args.jp, 'ja', 'jp')
