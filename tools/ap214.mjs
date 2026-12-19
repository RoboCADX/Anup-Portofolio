// Screen the STEP Part 21 exchange header. This is not geometric validation.
export function isAP214(bytes) {
  const header = bytes.subarray(0, 65536).toString('latin1')
    .replace(/\/\*[\s\S]*?\*\//g,' ').trimStart()
  const end = header.search(/\bENDSEC\s*;/i)
  if (end < 0 || !/^ISO-10303-21\s*;\s*HEADER\s*;/i.test(header)) return false
  const schema = /\bFILE_SCHEMA\s*\(\s*\(\s*'AUTOMOTIVE_DESIGN(?:_CC[12]|_DIS)?(?:\s*\{[\d\s]+\})?'\s*\)\s*\)\s*;\s*$/i
  return schema.test(header.slice(0,end))
    && /^ENDSEC\s*;\s*DATA\s*;/i.test(header.slice(end))
    && /ENDSEC\s*;\s*END-ISO-10303-21\s*;\s*$/i.test(bytes.subarray(-4096).toString('latin1'))
}
