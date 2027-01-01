// Contas do vídeo rápido, em WebAssembly. O quadro é montado direto em Y, U e V (o formato que o compressor de vídeo usa), sem passar pela placa de vídeo.
// Compilar: node ferramentas/rapido/compilar.mjs
#include <wasm_simd128.h>
#include <stdint.h>
typedef uint8_t u8; typedef uint16_t u16; typedef int32_t i32; typedef uint32_t u32;
#define EXP __attribute__((visibility("default")))
extern u8 __heap_base; static u32 topo = 0;
EXP u32 pegar(u32 n) { if (!topo) topo = ((u32)&__heap_base + 31) & ~31u; u32 p = topo; topo = (topo + n + 31) & ~31u; u32 tem = __builtin_wasm_memory_size(0) * 65536u; if (topo > tem && __builtin_wasm_memory_grow(0, (topo - tem + 65535) / 65536) == (unsigned long)-1) return 0; return p; }
EXP void soltar(void) { topo = 0; }
EXP void voltar(u32 p) { topo = p; }
// metade do tamanho (média de 2x2), para reduzir muito sem serrilhar. passo 2: U e V intercalados
EXP void metade(const u8 *o, i32 lo, i32 w, i32 h, i32 passo, u8 *d, i32 ld) {
  for (i32 y = 0; y + 1 < h; y += 2) { const u8 *a = o + y * lo, *b = a + lo; u8 *p = d + (y >> 1) * ld;
    for (i32 x = 0; x + 1 < w; x += 2) for (i32 c = 0; c < passo; c++) { i32 i = x * passo + c; p[(x >> 1) * passo + c] = (a[i] + a[i + passo] + b[i] + b[i + passo] + 2) >> 2; } } }
// um plano do trailer, redimensionado, por baixo do que fica por cima dele: saida = C + (trailer - zero) * A / 255
// xs: para cada coluna, posição de origem (byte) e peso 0..128. y0 e dy em 1/65536 de linha
EXP void plano(const u8 *o, i32 lo, i32 ho, i32 passo, const i32 *xi, const u8 *xp, i32 y0, i32 dy, u8 *d, i32 ld, const u8 *A, const u8 *C, i32 lm, i32 w, i32 h, i32 zero, u8 *l0, u8 *l1) {
  i32 em0 = -1, em1 = -1; const v128_t z = wasm_i16x8_splat(zero), meio = wasm_i32x4_splat(1 << 15), k = wasm_i32x4_splat(257);
  for (i32 y = 0; y < h; y++) { i32 sy = y0 + y * dy; if (sy < 0) sy = 0; i32 a = sy >> 16, f = (sy & 65535) >> 9; if (a >= ho - 1) { a = ho - 1; f = 0; } i32 b = a + 1 < ho ? a + 1 : a;
    if (em1 == a && em0 != a) { u8 *t = l0; l0 = l1; l1 = t; i32 e = em0; em0 = em1; em1 = e; }
    for (i32 q = 0; q < 2; q++) { i32 alvo = q ? b : a; if ((q ? em1 : em0) == alvo) continue; const u8 *s = o + alvo * lo; u8 *t = q ? l1 : l0; for (i32 x = 0; x < w; x++) { i32 i = xi[x], p = xp[x]; t[x] = (s[i] * (128 - p) + s[i + (p ? passo : 0)] * p + 64) >> 7; } if (q) em1 = alvo; else em0 = alvo; }
    u8 *D = d + y * ld; const u8 *al = A + y * lm, *c = C + y * lm; i32 x = 0; const v128_t fa = wasm_i16x8_splat(128 - f), fb = wasm_i16x8_splat(f), r6 = wasm_i16x8_splat(64);
    for (; x + 8 <= w; x += 8) { v128_t m = wasm_u16x8_shr(wasm_i16x8_add(wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_load8x8(l0 + x), fa), wasm_i16x8_mul(wasm_u16x8_load8x8(l1 + x), fb)), r6), 7);
      v128_t v = wasm_i16x8_sub(m, z), aa = wasm_u16x8_load8x8(al + x); v128_t lo4 = wasm_i32x4_shr(wasm_i32x4_add(wasm_i32x4_mul(wasm_i32x4_extmul_low_i16x8(v, aa), k), meio), 16), hi4 = wasm_i32x4_shr(wasm_i32x4_add(wasm_i32x4_mul(wasm_i32x4_extmul_high_i16x8(v, aa), k), meio), 16);
      v128_t s = wasm_i16x8_add(wasm_i16x8_narrow_i32x4(lo4, hi4), wasm_u16x8_load8x8(c + x)); wasm_v128_store64_lane(D + x, wasm_u8x16_narrow_i16x8(s, s), 0); }
    for (; x < w; x++) { i32 m = (l0[x] * (128 - f) + l1[x] * f + 64) >> 7, s = (((m - zero) * al[x] * 257 + 32768) >> 16) + c[x]; D[x] = s < 0 ? 0 : s > 255 ? 255 : s; } } }
// d = a + (b - a) * g / 256
EXP void mistura(const u8 *a, const u8 *b, u8 *d, i32 n, i32 g) { i32 i = 0; const v128_t ga = wasm_i16x8_splat(256 - g), gb = wasm_i16x8_splat(g), r = wasm_i16x8_splat(128);
  for (; i + 16 <= n; i += 16) { v128_t x = wasm_v128_load(a + i), y = wasm_v128_load(b + i);
    v128_t l = wasm_u16x8_shr(wasm_i16x8_add(wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_extend_low_u8x16(x), ga), wasm_i16x8_mul(wasm_u16x8_extend_low_u8x16(y), gb)), r), 8), h = wasm_u16x8_shr(wasm_i16x8_add(wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_extend_high_u8x16(x), ga), wasm_i16x8_mul(wasm_u16x8_extend_high_u8x16(y), gb)), r), 8);
    wasm_v128_store(d + i, wasm_u8x16_narrow_i16x8(l, h)); } for (; i < n; i++) d[i] = (a[i] * (256 - g) + b[i] * g + 128) >> 8; }
// RGBA para Y, U e V (BT.709, faixa de vídeo). somado: sem a base 16/128 em U e V não muda nada; serve para quadro inteiro e para as camadas
static i32 RY = 11966, GY = 40254, BY = 4064, RU = -6596, GU = -22189, GV = -26145, BV = -2639;
EXP void matriz(i32 velha) { if (velha) { RY = 16829; GY = 33039; BY = 6416; RU = -9714; GU = -19071; GV = -24103; BV = -4681; } else { RY = 11966; GY = 40254; BY = 4064; RU = -6596; GU = -22189; GV = -26145; BV = -2639; } }
static inline v128_t luma(v128_t p) { const v128_t m = wasm_i32x4_splat(255); v128_t r = wasm_v128_and(p, m), g = wasm_v128_and(wasm_u32x4_shr(p, 8), m), b = wasm_v128_and(wasm_u32x4_shr(p, 16), m);
  return wasm_i32x4_shr(wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_mul(r, wasm_i32x4_splat(RY)), wasm_i32x4_mul(g, wasm_i32x4_splat(GY))), wasm_i32x4_add(wasm_i32x4_mul(b, wasm_i32x4_splat(BY)), wasm_i32x4_splat((16 << 16) + 32768))), 16); }
EXP void yuv(const u8 *o, i32 lo, i32 w, i32 h, u8 *Y, i32 ly, u8 *U, u8 *V, i32 lc) {
  for (i32 y = 0; y < h; y++) { const u8 *s = o + y * lo; u8 *d = Y + y * ly; i32 x = 0; for (; x + 16 <= w; x += 16) { v128_t a = luma(wasm_v128_load(s + x * 4)), b = luma(wasm_v128_load(s + x * 4 + 16)), c = luma(wasm_v128_load(s + x * 4 + 32)), e = luma(wasm_v128_load(s + x * 4 + 48)); wasm_v128_store(d + x, wasm_u8x16_narrow_i16x8(wasm_i16x8_narrow_i32x4(a, b), wasm_i16x8_narrow_i32x4(c, e))); }
    for (; x < w; x++) d[x] = (s[x * 4] * RY + s[x * 4 + 1] * GY + s[x * 4 + 2] * BY + (16 << 16) + 32768) >> 16; }
  for (i32 y = 0; y + 1 < h; y += 2) { const u8 *s = o + y * lo, *t = s + lo; u8 *u = U + (y >> 1) * lc, *v = V + (y >> 1) * lc; for (i32 x = 0; x + 1 < w; x += 2) { i32 i = x * 4, r = s[i] + s[i + 4] + t[i] + t[i + 4], g = s[i + 1] + s[i + 5] + t[i + 1] + t[i + 5], b = s[i + 2] + s[i + 6] + t[i + 2] + t[i + 6];
    u[x >> 1] = (RU * r + GU * g + 28784 * b + (128 << 18) + (1 << 17)) >> 18; v[x >> 1] = (28784 * r + GV * g + BV * b + (128 << 18) + (1 << 17)) >> 18; } } }
// a mesma mistura, só nos blocos de 64 bytes que mudam com o brilho
EXP void blocos(const u8 *a, const u8 *b, u8 *d, const u8 *muda, i32 n, i32 g) { for (i32 i = 0, k = 0; i < n; i += 64, k++) if (muda[k]) mistura(a + i, b + i, d + i, n - i < 64 ? n - i : 64, g); }
EXP i32 diferentes(const u8 *a, const u8 *b, u8 *muda, i32 n) { i32 q = 0; for (i32 i = 0, k = 0; i < n; i += 64, k++) { u8 m = 0; for (i32 j = i; j < n && j < i + 64; j++) m |= a[j] != b[j]; muda[k] = m; q += m; } return q; }
EXP void copia(u8 *d, const u8 *o, i32 n) { __builtin_memcpy(d, o, n); }
// quanto do trailer passa em cada ponto: a diferença entre o banner com um trailer branco e com um preto
EXP void passa(const u8 *preto, const u8 *branco, i32 lo, i32 w, i32 h, u8 *A, u8 *Ac) { for (i32 y = 0; y < h; y++) for (i32 x = 0; x < w; x++) { i32 i = y * lo + x * 4, v = (branco[i] - preto[i] + branco[i + 1] - preto[i + 1] + branco[i + 2] - preto[i + 2] + 1) / 3; A[y * w + x] = v < 0 ? 0 : v; }
  for (i32 y = 0; y + 1 < h; y += 2) for (i32 x = 0; x + 1 < w; x += 2) { const u8 *a = A + y * w + x; Ac[(y >> 1) * (w >> 1) + (x >> 1)] = (a[0] + a[1] + a[w] + a[w + 1] + 2) >> 2; } }
