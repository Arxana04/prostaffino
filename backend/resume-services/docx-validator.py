import re
import stat
import sys
import zipfile
from urllib.parse import urlsplit
from xml.parsers import expat


WORD_NAMESPACES = {
    'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'http://purl.oclc.org/ooxml/wordprocessingml/main',
}
MAIN_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
PACKAGE_RELATIONS = 'http://schemas.openxmlformats.org/package/2006/relationships'
CONTENT_TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types'
UNSAFE_PART = re.compile(r'(?i)(?:^|/)(?:embeddings|activex|customui|vbaproject[^/]*|vbasignature[^/]*)(?:/|$)')
UNSAFE_FIELD = re.compile(r'(?i)\b(?:DDEAUTO|DDE|INCLUDETEXT|INCLUDEPICTURE|IMPORT|DATABASE|LINK)\b')
SAFE_HYPERLINKS = {'http', 'https', 'mailto'}
MAX_EXPANDED_BYTES = 24_000_000
MAX_PART_BYTES = 5_000_000
MAX_PARTS = 256


def reject(*_args):
    raise ValueError('Unsupported Word document')


def check_xml(data, name):
    root = ''
    depth = 0
    main_type = False
    main_relationship = False
    body = False
    field_depth = 0
    instruction = []

    def start(tag, attrs):
        nonlocal depth, root, main_type, main_relationship, body, field_depth
        depth += 1
        if depth > 100 or len(attrs) > 100:
            reject()
        if depth == 1:
            root = tag
        namespace, _, local = tag.rpartition(' ')
        if namespace == CONTENT_TYPES:
            content_type = attrs.get('ContentType', '')
            if any(term in content_type.lower() for term in ('macroenabled', 'activex', 'oleobject', 'vbaproject')):
                reject()
            if local == 'Override' and attrs.get('PartName') == '/word/document.xml':
                if content_type != MAIN_CONTENT_TYPE:
                    reject()
                main_type = True
        if namespace == PACKAGE_RELATIONS and local == 'Relationship':
            relation = attrs.get('Type', '').rsplit('/', 1)[-1].lower()
            target = attrs.get('Target', '')
            if relation in {'attachedtemplate', 'oleobject', 'package', 'control', 'vbaproject', 'afchunk'}:
                reject()
            if attrs.get('TargetMode', 'Internal').lower() != 'internal':
                if relation != 'hyperlink' or urlsplit(target).scheme.lower() not in SAFE_HYPERLINKS:
                    reject()
            elif relation == 'officedocument' and target.lstrip('/') == 'word/document.xml':
                main_relationship = True
        if namespace in WORD_NAMESPACES:
            if local == 'body' and depth == 2:
                body = True
            if local in {'object', 'altChunk', 'control'}:
                reject()
            if local == 'fldSimple' and UNSAFE_FIELD.search(attrs.get(namespace + ' instr', '')):
                reject()
            if local == 'instrText':
                field_depth = depth

    def end(_tag):
        nonlocal depth, field_depth
        if depth == field_depth:
            field_depth = 0
        depth -= 1

    def chars(value):
        if field_depth:
            instruction.append(value)

    parser = expat.ParserCreate(namespace_separator=' ')
    parser.StartDoctypeDeclHandler = reject
    parser.ExternalEntityRefHandler = reject
    parser.StartElementHandler = start
    parser.EndElementHandler = end
    parser.CharacterDataHandler = chars
    parser.Parse(data, True)
    if UNSAFE_FIELD.search(''.join(instruction)):
        reject()
    if name == '[Content_Types].xml' and (root != CONTENT_TYPES + ' Types' or not main_type):
        reject()
    if name == '_rels/.rels' and (root != PACKAGE_RELATIONS + ' Relationships' or not main_relationship):
        reject()
    if name == 'word/document.xml' and (root.rpartition(' ')[0] not in WORD_NAMESPACES or not root.endswith(' document') or not body):
        reject()


def check_docx(path):
    with open(path, 'rb') as source:
        if source.read(4) != b'PK\x03\x04':
            reject()
        with zipfile.ZipFile(source) as archive:
            source.seek(-len(archive.comment) - 22, 2)
            if source.read(4) != b'PK\x05\x06':
                reject()
            entries = archive.infolist()
            if not entries or len(entries) > MAX_PARTS or sum(item.file_size for item in entries) > MAX_EXPANDED_BYTES:
                reject()
            files = set()
            paths = set()
            for entry in entries:
                name = entry.filename
                normalized = name.rstrip('/').casefold()
                if normalized in paths or '\\' in name or any(part in {'', '.', '..'} for part in name.rstrip('/').split('/')):
                    reject()
                paths.add(normalized)
                if entry.is_dir():
                    if entry.file_size:
                        reject()
                    continue
                files.add(name)
                if (entry.orig_filename != name or entry.flag_bits & 1 or stat.S_ISLNK(entry.external_attr >> 16)
                        or UNSAFE_PART.search(name) or entry.file_size > MAX_PART_BYTES
                        or entry.compress_type not in {zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED}
                        or name.lower().endswith(('.bin', '.exe', '.dll', '.js', '.hta', '.ps1'))):
                    reject()
                data = archive.read(entry)
                if len(data) != entry.file_size:
                    reject()
                if name.lower().endswith(('.xml', '.rels', '.vml')):
                    check_xml(data, name)
            if not {'[Content_Types].xml', '_rels/.rels', 'word/document.xml'}.issubset(files):
                reject()


if __name__ == '__main__':
    try:
        check_docx(sys.argv[1])
    except (ValueError, LookupError, OSError, RuntimeError, expat.ExpatError, zipfile.BadZipFile):
        sys.exit(2)
