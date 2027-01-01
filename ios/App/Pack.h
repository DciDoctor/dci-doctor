#ifndef DC_PACK_H
#define DC_PACK_H
#include <stdint.h>
#include <stddef.h>
uint8_t *dc_block(const uint8_t *pack, size_t length, int index, size_t *written);
#endif
