// Stable, bit-exact deduplication for the static batches in mesh.js.
// All pointers refer to copies in one packed scratch buffer. Preserve
// first-use order, including for signed zero and packed normal bytes.
typedef unsigned int Word;
typedef unsigned char Byte;
typedef unsigned short Half;
typedef struct {
  Byte *base;
  Word size, step;
} Stream;

static Word readWord(const Byte *a, Word size, Word i) {
  if (size == 4)
    return ((const Word *)a)[i];
  if (size == 2)
    return ((const Half *)a)[i];
  return a[i];
}

int dedup(const Stream *streams, Word total, Word count, Word *table, Word room, Word *remap, Byte *indices,
          Word length, Word size) {
  Word kept = 0;
  // Zero is empty. The stored index is one-based.
  for (Word i = 0; i < room; i++)
    table[i] = 0;
  for (Word i = 0; i < count; i++) {
    Word hash = 0;
    for (Word j = 0; j < total; j++) {
      Stream s = streams[j];
      for (Word k = i * s.step, end = k + s.step; k < end; k++) {
        hash = (hash ^ readWord(s.base, s.size, k)) * 0x9e3779b1u;
        hash ^= hash >> 15;
      }
    }
    hash = (hash ^ (hash >> 16)) * 0x85ebca6bu;
    Word at = (hash ^ (hash >> 13)) & (room - 1);
    for (;;) {
      if (!table[at]) {
        if (kept != i)
          for (Word j = 0; j < total; j++) {
            Stream s = streams[j];
            Word stride = s.size * s.step;
            for (Word k = 0; k < stride; k++)
              s.base[kept * stride + k] = s.base[i * stride + k];
          }
        table[at] = kept + 1;
        remap[i] = kept++;
        break;
      }
      Word other = table[at] - 1, same = 1;
      for (Word j = 0; j < total && same; j++) {
        Stream s = streams[j];
        for (Word k = 0; k < s.step; k++) {
          if (readWord(s.base, s.size, other * s.step + k) != readWord(s.base, s.size, i * s.step + k)) {
            same = 0;
            break;
          }
        }
      }
      if (same) {
        remap[i] = other;
        break;
      }
      at = (at + 1) & (room - 1);
    }
  }
  if (kept != count)
    for (Word i = 0; i < length; i++) {
      Word input = readWord(indices, size, i);
      if (input >= count)
        return -1;
      Word value = remap[input];
      if (size == 4)
        ((Word *)indices)[i] = value;
      else if (size == 2)
        ((Half *)indices)[i] = value;
      else
        indices[i] = value;
    }
  return kept;
}
