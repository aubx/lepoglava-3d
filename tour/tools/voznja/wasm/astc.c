// Wasm implementation of astcBlocks in astc.js. Keep the rounding, operation
// order and tie breaks aligned with the JavaScript fallback so the encoder
// produces the same ASTC blocks and mean squared error.
typedef unsigned char byte;

// ASTC's interpolation values and their bit-reversed representations.
static const int places3[] = {0, 9, 18, 27, 37, 46, 55, 64};
static const int places2[] = {0, 21, 43, 64};
static const int turned3[] = {0, 4, 2, 6, 1, 5, 3, 7};
static const int turned2[] = {0, 2, 1, 3};
static const int after[] = {0, 2, 4, 5, 7};

// Scratch storage shared across blocks. Each Wasm instance encodes one
// image at a time. weight and spare alternate when trying a least-squares fit.
static byte texel[64];
static byte near[4], far[4], least[4], most[4];
static byte held[8], second[16], kept[16], other[8];
static byte wt[16], sp[16];
static byte *weight = wt, *spare = sp;

static void copy(byte *dst, const byte *src, int count) {
  for (int i = 0; i < count; ++i) {
    dst[i] = src[i];
  }
}

static double mx(double a, double b) { return a > b ? a : b; }

static int rnd(double n) {
  // Math.round chooses the integer toward positive infinity at a tie.
  // Compare the fractional part directly to avoid rounding n + 0.5.
  double floor = __builtin_floor(n);
  return (int)floor + (n - floor >= 0.5);
}

static int edge(double value, const byte *snap) {
  int index = value < 0 ? 0 : (value > 255 ? 255 : rnd(value));
  return snap ? snap[index] : index;
}

// Project each texel onto the RGBA endpoint line, then use ASTC's decoded
// interpolation values to measure the error of the chosen weights.
static double place(int count, const int *places) {
  double n0 = near[0], n1 = near[1], n2 = near[2], n3 = near[3];
  double d0 = far[0] - n0, d1 = far[1] - n1, d2 = far[2] - n2, d3 = far[3] - n3;
  double length = d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3;
  double scale = length ? (count - 1) / length : 0;
  int top = count - 1;
  double error = 0;
  for (int i = 0, at = 0; i < 16; ++i, at += 4) {
    double r = texel[at] - n0, g = texel[at + 1] - n1;
    double b = texel[at + 2] - n2, a = texel[at + 3] - n3;
    int step = rnd((r * d0 + g * d1 + b * d2 + a * d3) * scale);
    step = step < 0 ? 0 : (step > top ? top : step);
    weight[i] = step;

    double part = places[step] / 64.0;
    double e0 = d0 * part - r, e1 = d1 * part - g;
    double e2 = d2 * part - b, e3 = d3 * part - a;
    error += e0 * e0 + e1 * e1 + e2 * e2 + e3 * e3;
  }
  return error;
}

// Solve the least-squares endpoint fit with the weights held fixed.
static int refit(const int *places, const byte *snap) {
  double aa = 0, ab = 0, bb = 0;
  double l0 = 0, l1 = 0, l2 = 0, l3 = 0;
  double h0 = 0, h1 = 0, h2 = 0, h3 = 0;
  for (int i = 0, at = 0; i < 16; ++i, at += 4) {
    double b = places[weight[i]] / 64.0, a = 1 - b;
    double t0 = texel[at], t1 = texel[at + 1], t2 = texel[at + 2], t3 = texel[at + 3];
    aa += a * a;
    ab += a * b;
    bb += b * b;
    l0 += a * t0;
    l1 += a * t1;
    l2 += a * t2;
    l3 += a * t3;
    h0 += b * t0;
    h1 += b * t1;
    h2 += b * t2;
    h3 += b * t3;
  }
  double scale = aa * bb - ab * ab;
  if (scale < 1e-4) {
    return 0;
  }
  least[0] = edge((bb * l0 - ab * h0) / scale, snap);
  least[1] = edge((bb * l1 - ab * h1) / scale, snap);
  least[2] = edge((bb * l2 - ab * h2) / scale, snap);
  least[3] = edge((bb * l3 - ab * h3) / scale, snap);
  most[0] = edge((aa * h0 - ab * l0) / scale, snap);
  most[1] = edge((aa * h1 - ab * l1) / scale, snap);
  most[2] = edge((aa * h2 - ab * l2) / scale, snap);
  most[3] = edge((aa * h3 - ab * l3) / scale, snap);
  return 1;
}

// Fit a single line through all four channels. Start the power iteration
// with the covariance column for the channel with the largest variance.
static double line(int count, const int *places, const byte *snap) {
  double m0 = 0, m1 = 0, m2 = 0, m3 = 0;
  for (int at = 0; at < 64; at += 4) {
    m0 += texel[at];
    m1 += texel[at + 1];
    m2 += texel[at + 2];
    m3 += texel[at + 3];
  }
  m0 /= 16;
  m1 /= 16;
  m2 /= 16;
  m3 /= 16;

  double rr = 0, rg = 0, rb = 0, ra = 0;
  double gg = 0, gb = 0, ga = 0, bb = 0, ba = 0, aa = 0;
  for (int at = 0; at < 64; at += 4) {
    double r = texel[at] - m0, g = texel[at + 1] - m1;
    double b = texel[at + 2] - m2, a = texel[at + 3] - m3;
    rr += r * r;
    rg += r * g;
    rb += r * b;
    ra += r * a;
    gg += g * g;
    gb += g * b;
    ga += g * a;
    bb += b * b;
    ba += b * a;
    aa += a * a;
  }

  double x0, x1, x2, x3;
  if (rr >= gg && rr >= bb && rr >= aa) {
    x0 = rr;
    x1 = rg;
    x2 = rb;
    x3 = ra;
  } else if (gg >= bb && gg >= aa) {
    x0 = rg;
    x1 = gg;
    x2 = gb;
    x3 = ga;
  } else if (bb >= aa) {
    x0 = rb;
    x1 = gb;
    x2 = bb;
    x3 = ba;
  } else {
    x0 = ra;
    x1 = ga;
    x2 = ba;
    x3 = aa;
  }
  for (int round = 0; round < 4; ++round) {
    double y0 = rr * x0 + rg * x1 + rb * x2 + ra * x3;
    double y1 = rg * x0 + gg * x1 + gb * x2 + ga * x3;
    double y2 = rb * x0 + gb * x1 + bb * x2 + ba * x3;
    double y3 = ra * x0 + ga * x1 + ba * x2 + aa * x3;
    double size = mx(mx(__builtin_fabs(y0), __builtin_fabs(y1)), mx(__builtin_fabs(y2), __builtin_fabs(y3)));
    if (!size) {
      break;
    }
    x0 = y0 / size;
    x1 = y1 / size;
    x2 = y2 / size;
    x3 = y3 / size;
  }

  // Put the endpoints at the extremes of the projected texels.
  double length = x0 * x0 + x1 * x1 + x2 * x2 + x3 * x3;
  double first = 1e99, last = -1e99;
  for (int at = 0; at < 64; at += 4) {
    double along = (texel[at] - m0) * x0 + (texel[at + 1] - m1) * x1 + (texel[at + 2] - m2) * x2 +
                   (texel[at + 3] - m3) * x3;
    if (along < first) {
      first = along;
    }
    if (along > last) {
      last = along;
    }
  }
  first /= length;
  last /= length;
  near[0] = edge(m0 + x0 * first, snap);
  near[1] = edge(m1 + x1 * first, snap);
  near[2] = edge(m2 + x2 * first, snap);
  near[3] = edge(m3 + x3 * first, snap);
  far[0] = edge(m0 + x0 * last, snap);
  far[1] = edge(m1 + x1 * last, snap);
  far[2] = edge(m2 + x2 * last, snap);
  far[3] = edge(m3 + x3 * last, snap);

  // Try one endpoint refit above one squared byte of error per channel.
  double error = place(count, places);
  if (error > 64 && refit(places, snap)) {
    copy(held, near, 4);
    copy(held + 4, far, 4);
    byte *steps = weight;
    weight = spare;
    spare = steps;
    copy(near, least, 4);
    copy(far, most, 4);

    double moved = place(count, places);
    if (moved < error) {
      return moved;
    }
    copy(near, held, 4);
    copy(far, held + 4, 4);
    spare = weight;
    weight = steps;
  }
  return error;
}

// Fit an RGB line with a separate alpha plane. Alpha uses the minimum and
// maximum channel values as its endpoints. Both planes have four weights.
static double apart(const byte *snap) {
  double m0 = 0, m1 = 0, m2 = 0, lowest = 255, highest = 0;
  for (int at = 0; at < 64; at += 4) {
    double a = texel[at + 3];
    m0 += texel[at];
    m1 += texel[at + 1];
    m2 += texel[at + 2];
    if (a < lowest) {
      lowest = a;
    }
    if (a > highest) {
      highest = a;
    }
  }
  m0 /= 16;
  m1 /= 16;
  m2 /= 16;

  double rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
  for (int at = 0; at < 64; at += 4) {
    double r = texel[at] - m0, g = texel[at + 1] - m1, b = texel[at + 2] - m2;
    rr += r * r;
    rg += r * g;
    rb += r * b;
    gg += g * g;
    gb += g * b;
    bb += b * b;
  }

  double x0, x1, x2;
  if (rr >= gg && rr >= bb) {
    x0 = rr;
    x1 = rg;
    x2 = rb;
  } else if (gg >= bb) {
    x0 = rg;
    x1 = gg;
    x2 = gb;
  } else {
    x0 = rb;
    x1 = gb;
    x2 = bb;
  }
  for (int round = 0; round < 4; ++round) {
    double y0 = rr * x0 + rg * x1 + rb * x2;
    double y1 = rg * x0 + gg * x1 + gb * x2;
    double y2 = rb * x0 + gb * x1 + bb * x2;
    double size = mx(mx(__builtin_fabs(y0), __builtin_fabs(y1)), mx(__builtin_fabs(y2), 0.0));
    if (!size) {
      break;
    }
    x0 = y0 / size;
    x1 = y1 / size;
    x2 = y2 / size;
  }

  double length = x0 * x0 + x1 * x1 + x2 * x2;
  double first = 1e99, last = -1e99;
  for (int at = 0; at < 64; at += 4) {
    double along = (texel[at] - m0) * x0 + (texel[at + 1] - m1) * x1 + (texel[at + 2] - m2) * x2;
    if (along < first) {
      first = along;
    }
    if (along > last) {
      last = along;
    }
  }
  if (length) {
    first /= length;
    last /= length;
  } else {
    first = last = 0;
  }
  near[0] = edge(m0 + x0 * first, snap);
  near[1] = edge(m1 + x1 * first, snap);
  near[2] = edge(m2 + x2 * first, snap);
  far[0] = edge(m0 + x0 * last, snap);
  far[1] = edge(m1 + x1 * last, snap);
  far[2] = edge(m2 + x2 * last, snap);
  near[3] = snap[(int)lowest];
  far[3] = snap[(int)highest];

  double n0 = near[0], n1 = near[1], n2 = near[2], n3 = near[3];
  double d0 = far[0] - n0, d1 = far[1] - n1, d2 = far[2] - n2, d3 = far[3] - n3;
  double colour = d0 * d0 + d1 * d1 + d2 * d2;
  double scale = colour ? 3 / colour : 0;
  double error = 0;
  for (int i = 0, at = 0; i < 16; ++i, at += 4) {
    double r = texel[at] - n0, g = texel[at + 1] - n1;
    double b = texel[at + 2] - n2, a = texel[at + 3] - n3;
    int step = rnd((r * d0 + g * d1 + b * d2) * scale);
    step = step < 0 ? 0 : (step > 3 ? 3 : step);
    weight[i] = step;
    int clear = d3 ? rnd(a / d3 * 3.0) : 0;
    clear = clear < 0 ? 0 : (clear > 3 ? 3 : clear);
    second[i] = clear;

    double part = places2[step] / 64.0;
    double e0 = d0 * part - r, e1 = d1 * part - g, e2 = d2 * part - b;
    double e3 = d3 * places2[clear] / 64.0 - a;
    error += e0 * e0 + e1 * e1 + e2 * e2 + e3 * e3;
  }
  return error;
}

static void writeBits(byte *out, int to, int bit, int value) {
  int at = to + (bit >> 3);
  value <<= (bit & 7);
  out[at] |= value;
  if (value > 255) {
    out[at + 1] |= (value >> 8);
  }
}

// Quantized RGBA endpoints start at bit 17. Each endpoint component is a
// trit plus ordinary bits. Up to five trits share one encoded byte.
static void writeEnds(byte *out, int to, int bits, const byte *index, const byte *threes) {
  int bit = 17;
  for (int from = 0; from < 8; from += 5) {
    int count = 8 - from < 5 ? 8 - from : 5;
    int key = 0;
    for (int i = count - 1; i >= 0; --i) {
      int component = (from + i) >> 1;
      int value = index[((from + i) & 1) ? far[component] : near[component]];
      key = key * 3 + (value >> bits);
    }
    int packed = threes[key];
    for (int i = 0; i < count; ++i) {
      int component = (from + i) >> 1;
      int value = index[((from + i) & 1) ? far[component] : near[component]];
      writeBits(out, to, bit, value & ((1 << bits) - 1));
      bit += bits;

      int wide = (i == 2 || i == 4) ? 1 : 2;
      writeBits(out, to, bit, (packed >> after[i]) & ((1 << wide) - 1));
      bit += wide;
    }
  }
}

// The JavaScript caller supplies three regions in linear memory: width ×
// height × 4 source bytes in RGBA order, ceil(width/4) × ceil(height/4) × 16
// output bytes, and the 1267-byte table below. The return value is the mean
// squared error per channel over all padded blocks, matching astcBlocks.off.
double encode(const byte *source, byte *out, int width, int height, int flip, int clear, const byte *tables) {
  // astc.js builds four 256-entry tables, then the 243-entry trit table.
  const byte *index48 = tables;
  const byte *snap48 = tables + 256;
  const byte *index192 = tables + 512;
  const byte *snap192 = tables + 768;
  const byte *threes = tables + 1024;

  int across = (width + 3) >> 2, down = (height + 3) >> 2;
  double off = 0;
  for (int by = 0, to = 0; by < down; ++by) {
    for (int bx = 0; bx < across; ++bx, to += 16) {
      // Extend the edge texels to complete a block, then map rows to the
      // source orientation specified by flip.
      int same = 1;
      for (int y = 0, at = 0; y < 4; ++y) {
        int row = by * 4 + y;
        if (row >= height) {
          row = height - 1;
        }
        if (flip) {
          row = height - 1 - row;
        }
        for (int x = 0; x < 4; ++x, at += 4) {
          int column = bx * 4 + x;
          if (column >= width) {
            column = width - 1;
          }
          int from = (row * width + column) * 4;
          int r = texel[at] = source[from];
          int g = texel[at + 1] = source[from + 1];
          int b = texel[at + 2] = source[from + 2];
          int a = texel[at + 3] = source[from + 3];
          if (at && same && (r != texel[0] || g != texel[1] || b != texel[2] || a != texel[3])) {
            same = 0;
          }
        }
      }

      int opaque = 1;
      for (int at = 3; at < 64; at += 4) {
        if (texel[at] != 255) {
          opaque = 0;
          break;
        }
      }
      // Borrow visible RGB for fully transparent texels to preserve detail
      // at cutout edges when the caller enables clear.
      if (clear && !opaque && !same) {
        double r = 0, g = 0, b = 0, shown = 0;
        for (int at = 0; at < 64; at += 4) {
          if (texel[at + 3]) {
            r += texel[at];
            g += texel[at + 1];
            b += texel[at + 2];
            ++shown;
          }
        }
        if (shown && shown < 16) {
          r = rnd(r / shown);
          g = rnd(g / shown);
          b = rnd(b / shown);
          for (int at = 0; at < 64; at += 4) {
            if (!texel[at + 3]) {
              texel[at] = r;
              texel[at + 1] = g;
              texel[at + 2] = b;
            }
          }
        }
      }

      // Each block has one partition. The two transparent block fits use
      // different endpoint quantization, and a tie goes to the single plane.
      int kind = 0;
      if (same) {
        for (int c = 0; c < 4; ++c) {
          near[c] = far[c] = texel[c];
        }
        for (int i = 0; i < 16; ++i) {
          weight[i] = 0;
        }
      } else if (opaque) {
        off += line(8, places3, 0);
      } else {
        double split = apart(snap48);
        copy(other, near, 4);
        copy(other + 4, far, 4);
        copy(kept, weight, 16);

        double joined = line(8, places3, snap192);
        off += joined < split ? joined : split;
        if (joined <= split) {
          kind = 1;
        } else {
          kind = 2;
          for (int c = 0; c < 4; ++c) {
            near[c] = other[c];
            far[c] = other[c + 4];
          }
          copy(weight, kept, 16);
        }
      }

      // ASTC uses endpoint brightness order to signal a different decoding
      // mode. Keep the brighter endpoint last and reverse the weights.
      if (far[0] + far[1] + far[2] < near[0] + near[1] + near[2]) {
        int top = (kind == 2 || (!opaque && same)) ? 3 : 7;
        for (int c = 0; c < 4; ++c) {
          int swap = near[c];
          near[c] = far[c];
          far[c] = swap;
        }
        for (int i = 0; i < 16; ++i) {
          weight[i] = top - weight[i];
        }
        if (kind == 2) {
          for (int i = 0; i < 16; ++i) {
            second[i] = 3 - second[i];
          }
        }
      }

      // Output shares reusable linear memory, so clear the block before
      // writing its header and endpoints. Weights pack backward from bit 127.
      int fine = opaque || kind == 1;
      for (int i = 0; i < 16; ++i) {
        out[to + i] = 0;
      }
      out[to] = fine ? 0x53 : 0x42;
      out[to + 1] = (opaque ? 0 : 0x80) | (kind == 2 ? 4 : 0);
      out[to + 2] = 1;
      if (kind == 1) {
        writeEnds(out, to, 6, index192, threes);
      } else if (kind == 2) {
        writeEnds(out, to, 4, index48, threes);
        writeBits(out, to, 62, 3); // Select alpha for the second plane.
      } else {
        for (int c = 0, at = to + 2; c < (opaque ? 3 : 4); ++c) {
          out[at] |= ((near[c] << 1) & 255);
          out[++at] |= (near[c] >> 7);
          out[at] |= ((far[c] << 1) & 255);
          out[++at] |= (far[c] >> 7);
        }
      }
      if (fine) {
        for (int i = 0; i < 16; ++i) {
          writeBits(out, to, 125 - 3 * i, turned3[weight[i]]);
        }
      } else if (kind == 2) {
        for (int i = 0; i < 16; ++i) {
          writeBits(out, to, 126 - 4 * i, turned2[weight[i]]);
          writeBits(out, to, 124 - 4 * i, turned2[second[i]]);
        }
      } else {
        for (int i = 0; i < 16; ++i) {
          writeBits(out, to, 126 - 2 * i, turned2[weight[i]]);
        }
      }
    }
  }
  return off / (across * down * 64);
}
