"""Run after validating the Chinese build. Assemble only checked editions."""
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote
from xml.etree import ElementTree

from editions import ORIGIN, ROUTES, alternates

root = Path(__file__).resolve().parents[1]
site = root / 'site'

def verify(directory, prefix):
    sitemap = ElementTree.parse(directory / 'sitemap.xml')
    urls = {node.text for node in sitemap.findall('.//{*}loc')}
    if not urls or not all(url.startswith(ORIGIN + prefix) and 'weiser/' not in unquote(url).lower() for url in urls):
        raise ValueError(f'Unexpected sitemap scope in {directory}')
    for url in urls:
        page = directory / unquote(url[len(ORIGIN + prefix):]) / 'index.html'
        content = page.read_text(encoding='utf-8')
        if f'rel="canonical" href="{url}"' not in content or 'name="description"' not in content:
            raise ValueError(f'Invalid metadata at {page}')
    search = json.loads((directory / 'search/search_index.json').read_text(encoding='utf-8'))
    if not search['docs'] or any('weiser/' in unquote(d['location']).lower() for d in search['docs']):
        raise ValueError('Unexpected search index')
    return len(urls)

with TemporaryDirectory() as temp:
    builds = {'zh':site, 'en':Path(temp)/'en', 'ja':Path(temp)/'ja'}
    for lang, dest in builds.items():
        if lang != 'zh':
            subprocess.run([sys.executable,'-m','mkdocs','build','--strict','--clean','-f',f'mkdocs.{lang}.yml','-d',str(dest)],cwd=root,check=True)
        print(lang, verify(dest, '' if lang=='zh' else lang+'/'))
    for lang, dest in builds.items():
        sitemap = ElementTree.parse(dest / 'sitemap.xml')
        links = {node.findtext('{*}loc'): {a.get('hreflang'): a.get('href')
                 for a in node.findall('{http://www.w3.org/1999/xhtml}link')}
                 for node in sitemap.getroot()}
        for pair in ROUTES:
            group = alternates(*pair)
            url = group['zh-CN' if lang == 'zh' else lang]
            if links.get(url) != group:
                raise ValueError(f'Invalid hreflang group at {url}')
    for lang in ('en','ja'):
        if (site/lang).exists():
            raise ValueError('Run a clean Chinese build before assembling editions')
        shutil.copytree(builds[lang],site/lang)
