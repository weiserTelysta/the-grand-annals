"""Only publish reciprocal translations. The notebook is never a build root."""
from urllib.parse import quote, unquote

ORIGIN = 'https://annals.telysta.com/'
ROUTES = [
    ('', ''),
    ('世界总览/世界基础/', 'world/'),
    ('星辰微光/', 'human/'),
]

def on_page_context(context, page, config, nav):
    lang = config.theme['language']
    for source, translated in ROUTES:
        urls = {'zh-CN': source, 'en': 'en/' + translated, 'ja': 'ja/' + translated}
        if unquote(page.url).strip('/') == (source if lang == 'zh' else translated).strip('/'):
            context['editions'] = {code: ORIGIN + quote(url) for code, url in urls.items()}
            break
    return context


def alternates(source, target):
    original = ORIGIN + quote(source)
    return {'zh-CN': original, 'en': ORIGIN + 'en/' + quote(target),
            'ja': ORIGIN + 'ja/' + quote(target), 'x-default': original}


def on_post_build(config):
    # Material uses head alternates as sitemap discovery roots. Publish
    # page-level translation pairs in XML to keep each search tree local.
    import gzip
    from pathlib import Path
    from xml.etree import ElementTree as ET

    lang = config.theme['language']
    path = Path(config.site_dir) / 'sitemap.xml'
    tree = ET.parse(path)
    ET.register_namespace('', 'http://www.sitemaps.org/schemas/sitemap/0.9')
    html = 'http://www.w3.org/1999/xhtml'
    ET.register_namespace('xhtml', html)
    pages = {entry.findtext('{*}loc'): entry for entry in tree.getroot()}
    for pair in ROUTES:
        links = alternates(*pair)
        entry = pages[links['zh-CN' if lang == 'zh' else lang]]
        for code, url in links.items():
            ET.SubElement(entry, f'{{{html}}}link', rel='alternate', hreflang=code, href=url)
    ET.indent(tree)
    tree.write(path, encoding='utf-8', xml_declaration=True)
    path.with_suffix('.xml.gz').write_bytes(gzip.compress(path.read_bytes(), mtime=0))
