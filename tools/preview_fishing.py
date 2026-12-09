"""Render the actual firmware screen builder with pinned LVGL on the host.

Uses an isolated generated translation unit, not a separate UI reimplementation.
Run with a host GCC in PATH (MSYS on Windows). Writes PPM screen previews.
"""
from pathlib import Path
import concurrent.futures
import hashlib
import os
import subprocess

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
out = ROOT / 'build/fishing-preview'
out.mkdir(parents=True, exist_ok=True)
lv = ROOT / 'managed_components/lvgl__lvgl'
conf = out / 'lv_conf.h'
conf.write_text('''#pragma once
#define LV_CONF_H
#define LV_COLOR_DEPTH 16
#define LV_USE_OS LV_OS_NONE
#define LV_USE_STDLIB_MALLOC LV_STDLIB_BUILTIN
#define LV_MEM_SIZE (32 * 1024)
#define LV_USE_STDLIB_STRING LV_STDLIB_CLIB
#define LV_USE_STDLIB_SPRINTF LV_STDLIB_CLIB
#define LV_USE_LOG 1
#define LV_LOG_LEVEL LV_LOG_LEVEL_WARN
#define LV_FONT_MONTSERRAT_14 1
#define LV_USE_FONT_PLACEHOLDER 1
''', encoding='utf-8')
main = (ROOT / 'main/fishing_main.c').read_text(encoding='utf-8')
declarations = main[main.index('static lv_obj_t *state_label'):main.index('static void on_key')]
builder = main[main.index('static lv_obj_t *label('):main.index('void app_main(')]
source = out / 'actual_ui.c'
source.write_text('''#include "lvgl.h"
#include "fishing_text.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
LV_FONT_DECLARE(fishing_font_16);
LV_FONT_DECLARE(fishing_font_22);
''' + declarations + builder + '''
static unsigned char pixels[240*320*3], draw_buffer[240*30*3];
static void flush(lv_display_t *d, const lv_area_t *a, uint8_t *p) {
    for (int y=a->y1;y<=a->y2;y++) {
        memcpy(pixels+(y*240+a->x1)*3,p,(a->x2-a->x1+1)*3);
        p+=(a->x2-a->x1+1)*3;
    }
    lv_display_flush_ready(d);
}
static void save(const char *name) {
    lv_refr_now(NULL); char path[256];
    snprintf(path,sizeof(path),"build/fishing-preview/%s.ppm",name);
    FILE *f=fopen(path,"wb"); assert(f); fprintf(f,"P6\\n240 320\\n255\\n");
    for(int i=0;i<240*320;i++){fputc(pixels[i*3+2],f);fputc(pixels[i*3+1],f);fputc(pixels[i*3],f);}
    fclose(f);
}
static void fonts(void) {
    FILE *f=fopen("assets/fonts/fishing_glyphs.txt","rb"); assert(f); int c; unsigned count=0;
    while((c=fgetc(f))!=EOF) {
        uint32_t cp=(unsigned)c;
        if(c>=0xc0) {
            unsigned n=c<0xe0?1:c<0xf0?2:3; cp&=(1u<<(6-n))-1;
            while(n--){int b=fgetc(f);assert(b>=0x80&&b<=0xbf);cp=(cp<<6)|(b&63);}
        }
        const lv_font_t *fs[]={&fishing_font_16,&fishing_font_22};
        for(unsigned i=0;i<2;i++) {
            lv_font_glyph_dsc_t d={0};
            assert(lv_font_get_glyph_dsc(fs[i],&d,cp,0)&&!d.is_placeholder);
        }
        count++;
    }
    fclose(f); printf("Glyph coverage: %u characters x 2 font sizes: PASS\\n",count);
}
int main(void) {
    lv_init(); fonts();
    lv_display_t *d=lv_display_create(240,320);
    lv_display_set_color_format(d,LV_COLOR_FORMAT_RGB888);
    lv_display_set_buffers(d,draw_buffer,NULL,sizeof(draw_buffer),LV_DISPLAY_RENDER_MODE_PARTIAL);
    lv_display_set_flush_cb(d,flush); build_screen(); save("startup");
    lv_label_set_text(state_label,TEXT_READY); lv_label_set_text(connection_label,"Lakeside-12AB");
    lv_label_set_text(battery_label,"100%"); save("rod-ready");
    lv_label_set_text(role_label,TEXT_REEL); lv_label_set_text(help_label,TEXT_REEL_HINT);
    lv_label_set_text(state_label,TEXT_HOLD_STILL); save("reel-calibration");
    lv_label_set_text(connection_label,TEXT_LINKED); lv_label_set_text(help_label,TEXT_HINT);
    lv_label_set_text(state_label,TEXT_READY); lv_label_set_text(speed_label,"360 deg/s");
    lv_bar_set_value(motion_bar,50,LV_ANIM_OFF); save("reel-connected");
    lv_label_set_text(state_label,TEXT_SENSOR_ERROR); lv_label_set_text(connection_label,TEXT_BLE_ERROR);
    lv_label_set_text(battery_label,"--%"); save("sensor-error");
    lv_mem_monitor_t before,after; lv_mem_monitor(&before);
    for(int i=0;i<1000;i++) {
        lv_label_set_text_fmt(speed_label,"%d deg/s",i%721);
        lv_bar_set_value(motion_bar,i%101,LV_ANIM_OFF); lv_refr_now(NULL);
    }
    lv_mem_monitor(&after); assert(after.free_size+512>=before.free_size);
    puts("Actual LVGL screen builder, states and 1000 updates: PASS");
}
''', encoding='utf-8')
sources = list((lv / 'src').rglob('*.c')) + [source] + list((ROOT / 'assets/fonts').glob('fishing_font_*.c'))
def compile_one(src):
    obj = out / (hashlib.sha256((str(src)).encode() + conf.read_bytes()).hexdigest()[:20] + '.o')
    if not obj.exists() or obj.stat().st_mtime < src.stat().st_mtime:
        subprocess.run(['gcc', '-std=gnu11', '-O1', '-DLV_CONF_INCLUDE_SIMPLE', '-I' + str(out),
            '-I' + str(lv), '-I' + str(ROOT / 'main'), '-c', str(src), '-o', str(obj)], check=True,
            stdout=subprocess.DEVNULL)
    return str(obj)
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    objects = list(pool.map(compile_one, sources))
response = out / 'objects.rsp'
response.write_text('\n'.join(objects), encoding='utf-8')
program = out / 'preview'
subprocess.run(['gcc', '@' + str(response), '-lm', '-o', str(program)], check=True)
subprocess.run([str(program)], check=True)
