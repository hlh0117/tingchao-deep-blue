idf_component_register(
    SRCS "fishing_main.c"
         "fishing_motion.c"
         "fishing_ble.c"
         "../assets/fonts/fishing_font_16.c"
         "../assets/fonts/fishing_font_22.c"
    INCLUDE_DIRS "."
    REQUIRES bsp bt esp_event esp_hw_support esp_timer nvs_flash
)
