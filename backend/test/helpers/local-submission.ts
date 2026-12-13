import { createHash, randomUUID } from 'node:crypto';
import { crc32 } from 'node:zlib';

const address = 'http://localhost:3000';

export function pdf(blocked = false, lines: readonly string[] = []) {
  const escape = (value: string) => value.replace(/[()\\]/g, '\\$&');
  const stream = lines.length ? 'BT /F1 12 Tf 40 700 Td 18 TL\n' +
    lines.map(line => `(${escape(line)}) Tj T*\n`).join('') + 'ET\n' : 'q\nQ\n';
  const parts = [
    '<< /Type /Catalog /Pages 2 0 R' + (blocked ? ' /OpenAction [3 0 R /Fit]' : '') + ' >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << ' +
      (lines.length ? '/Font << /F1 5 0 R >> ' : '') + '>> /Contents 4 0 R >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream',
  ];
  if (lines.length) parts.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  let output = '%PDF-1.4\n';
  const offsets = parts.map((object, index) => {
    const start = output.length;
    output += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return start.toString().padStart(10, '0') + ' 00000 n \n';
  });
  const position = output.length;
  const size = parts.length + 1;
  output += 'xref\n0 ' + size + '\n0000000000 65535 f \n' + offsets.join('') +
    'trailer\n<< /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + position + '\n%%EOF\n';
  return Buffer.from(output, 'ascii');
}

export function docx(includeDocument = true) {
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ...(includeDocument ? { 'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:body><w:p><w:r><w:t>Synthetic resume fixture</w:t></w:r></w:p></w:body></w:document>' } : {}),
  };
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [filename, content] of Object.entries(parts)) {
    const name = Buffer.from(filename);
    const data = Buffer.from(content);
    const crc = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    files.push(header, name, data);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    directory.push(entry, name);
    offset += header.length + name.length + data.length;
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(parts).length, 8);
  end.writeUInt16LE(Object.keys(parts).length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, central, end]);
}

export function submit(email: string, bytes: Buffer, key = randomUUID(), changes: Record<string, unknown> = {}, origin = address,
  mediaType = 'application/pdf') {
  const form = new FormData();
  form.append('manifest', JSON.stringify({
    fullName: 'Synthetic Resume Applicant', email, phone: '+911234567890', location: 'Test City',
    experienceYears: 2.5, preferredRole: 'Test Role', recruitmentConsent: true,
    privacyNoticeAcknowledged: true, privacyNoticeVersion: 'local-recruitment-v1',
    resumeSha256: createHash('sha256').update(bytes).digest('hex'),
    turnstileToken: 'local-candidate-application', ...changes,
  }));
  form.append('resume', new Blob([new Uint8Array(bytes)], { type: mediaType }), 'sample.pdf');
  return fetch(address + '/api/v1/public/candidate-submissions', {
    method: 'POST', body: form, headers: { Origin: origin, 'Idempotency-Key': key },
  });
}
