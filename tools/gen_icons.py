#!/usr/bin/env python3
"""Génère les icônes PWA LibreCV (carré accent + étoile blanche)."""
import math, struct, zlib, os

def make(size, path):
    bg = (0x52, 0x67, 0xE8)
    fg = (255, 255, 255)
    cx = cy = size / 2
    r_out = size * 0.30
    r_in = size * 0.13
    # sommets de l'étoile (5 branches), pointe vers le haut
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        r = r_out if i % 2 == 0 else r_in
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    radius = size * 0.18  # coins arrondis

    def rounded(x, y):
        m = radius
        if x < m and y < m:
            return (x - m) ** 2 + (y - m) ** 2 <= m * m
        if x >= size - m and y < m:
            return (x - (size - m - 1)) ** 2 + (y - m) ** 2 <= m * m
        if x < m and y >= size - m:
            return (x - m) ** 2 + (y - (size - m - 1)) ** 2 <= m * m
        if x >= size - m and y >= size - m:
            return (x - (size - m - 1)) ** 2 + (y - (size - m - 1)) ** 2 <= m * m
        return True

    def in_star(x, y):
        # ray casting
        inside = False
        n = len(pts)
        j = n - 1
        for i in range(n):
            xi, yi = pts[i]
            xj, yj = pts[j]
            if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
                inside = not inside
            j = i
        return inside

    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filtre None
        for x in range(size):
            if not rounded(x, y):
                raw += b'\x00\x00\x00\x00'
            elif in_star(x, y):
                raw += bytes(fg) + b'\xff'
            else:
                raw += bytes(bg) + b'\xff'

    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(png)
    print('wrote', path, len(png), 'bytes')

make(512, 'icons/icon-512.png')
make(192, 'icons/icon-192.png')
