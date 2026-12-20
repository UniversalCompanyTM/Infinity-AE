"""FNV-1a 32-bit over UTF-16 code units, matching the JS engine's `fnv1aHex`.

JS side: `h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193)` where
`Math.imul` is a 32-bit integer multiply. The Python equivalent is a plain
multiplication masked to 32 bits, fed by the string's UTF-16 code units.
"""

__all__ = ["fnv1a_hex"]


def fnv1a_hex(payload: str) -> str:
    """Compute the same `fnv1a:xxxxxxxx` string the JS engine produces.

    `payload` must be the exact JS `JSON.stringify` of the signed core so the
    hashes agree across implementations.
    """
    h = 0x811C9DC5
    units = payload.encode("utf-16-le")
    for i in range(0, len(units), 2):
        code_unit = units[i] | (units[i + 1] << 8)
        h ^= code_unit
        h = (h * 0x01000193) & 0xFFFFFFFF
    return "fnv1a:" + format(h, "08x")
