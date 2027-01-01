#include "Pack.h"
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

static size_t read32(const uint8_t *s) {
    return ((size_t)s[0]<<24) | ((size_t)s[1]<<16) | ((size_t)s[2]<<8) | s[3];
}

uint8_t *dc_block(const uint8_t *pack,size_t length,int index,size_t *written) {
    const size_t table = 8+20000*8, limit=16000000;
    if (!pack || !written || length<table || index<0 || index>=20000 ||
        memcmp(pack,"K9KP0001",8)!=0) return NULL;
    const uint8_t *row=pack+8+8*index;
    size_t off=read32(row), size=read32(row+4);
    if (!size || size>4000000 || off<table || off>length || size>length-off) return NULL;
    z_stream z={0};
    if (inflateInit2(&z,16+MAX_WBITS)!=Z_OK) return NULL;
    uint8_t *data=malloc(limit);
    if (!data) { inflateEnd(&z);return NULL; }
    z.next_in=(Bytef *)(pack+off); z.avail_in=(uInt)size;
    z.next_out=data; z.avail_out=(uInt)limit;
    int rc=inflate(&z,Z_FINISH);
    int ok=rc==Z_STREAM_END && z.avail_in==0 && z.total_out>0;
    *written=(size_t)z.total_out;
    inflateEnd(&z);
    if (!ok) {free(data);return NULL;}
    return data;
}
