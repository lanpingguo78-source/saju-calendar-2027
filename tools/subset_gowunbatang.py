#!/usr/bin/env python3
"""고운바탕(Gowun Batang) woff2 서브셋 생성 스크립트

원본 TTF(약 8MB × 2)를 PWA 오프라인 캐시에 넣기 좋게 woff2로 서브셋한다.
- 포함 글자: 앱 소스(index.html·styles.css·app.js·manseryeok.js·manifest.json)에 쓰인 모든 글자
  + 한글 음절 전체(11,172자, 이름에 어떤 한글 음절이 와도 고운바탕으로 표시)
  + ASCII 인쇄 문자 + 자주 쓰는 문장부호
- 사용법:
    # 원본 TTF 두 개와 OFL.txt를 받아 둔 폴더를 인자로 준다
    #   https://github.com/google/fonts/tree/main/ofl/gowunbatang
    python3 tools/subset_gowunbatang.py /path/to/gowunbatang_src
- 필요 패키지: fonttools, brotli (pip install fonttools brotli)
- 결과물: fonts/GowunBatang-Regular.woff2 · fonts/GowunBatang-Bold.woff2
  (SIL Open Font License 1.1 — fonts/OFL.txt 동봉)
"""
import os
import sys
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
OUT_DIR = os.path.join(PROJECT, 'fonts')
SOURCE_FILES = ['index.html', 'styles.css', 'app.js', 'manseryeok.js', 'manifest.json']
PUNCT = '·—–‘’“”…※×÷~∼℃％‰《》「」『』【】（）〔〕〈〉•‧\u00a0\u2002\u2003\u2009\u2212'


def collect_chars():
    chars = set()
    for name in SOURCE_FILES:
        with open(os.path.join(PROJECT, name), encoding='utf-8') as f:
            chars.update(f.read())
    # 한글 음절 전체 (가 U+AC00 ~ 힣 U+D7A3)
    chars.update(chr(c) for c in range(0xAC00, 0xD7A4))
    # ASCII 인쇄 문자
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update(PUNCT)
    return {c for c in chars if ord(c) >= 0x20}


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src_dir = sys.argv[1]
    os.makedirs(OUT_DIR, exist_ok=True)
    text_file = os.path.join('/tmp', 'gowunbatang_chars.txt')
    with open(text_file, 'w', encoding='utf-8') as f:
        f.write(''.join(sorted(collect_chars())))
    print('chars:', len(open(text_file, encoding='utf-8').read()))
    for weight in ('Regular', 'Bold'):
        src = os.path.join(src_dir, f'GowunBatang-{weight}.ttf')
        out = os.path.join(OUT_DIR, f'GowunBatang-{weight}.woff2')
        cmd = [
            sys.executable, '-m', 'fontTools.subset', src,
            f'--text-file={text_file}', '--flavor=woff2', f'--output-file={out}',
            '--layout-features=kern,liga,ccmp,locl,mark,mkmk', '--no-hinting',
        ]
        subprocess.run(cmd, check=True)
        print(out, os.path.getsize(out), 'bytes')
    ofl = os.path.join(src_dir, 'OFL.txt')
    if os.path.exists(ofl):
        with open(ofl, encoding='utf-8') as s, open(os.path.join(OUT_DIR, 'OFL.txt'), 'w', encoding='utf-8') as d:
            d.write(s.read())


if __name__ == '__main__':
    main()


