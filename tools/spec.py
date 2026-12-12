from __future__ import annotations
import math

INSET_X = 0.205       # горизонтальне поле всередині canvas цифри
INSET_Y = 0.115       # вертикальне поле всередині canvas цифри
STROKE_RATIO = 0.058  # товщина штриха відносно висоти цифри (~6.4 px у XL, ~5.6 px у L)
COLON_DOT_RATIO = 0.044  # радіус крапок двокрапки відносно висоти
SIGMA_INNER_RATIO = 0.022  # щільне ближнє світіння навколо нитки
SIGMA_RATIO = 0.054   # широке зовнішнє розсіювання в колбі (~6.0 px у XL)

AOD_STROKE_PX = 4     # контур Garmin AOD (лише XL); активний штрих ~6.4 px

SETS: dict[str, dict[str, tuple[int, int]]] = {
    "XL":  {"tube": (90, 178),  "digit": (62, 111),  "colon": (22, 111), "window": (14, 26)},
    "L":   {"tube": (84, 166),  "digit": (58, 104),  "colon": (20, 104), "window": (13, 24)},
    "IOS": {"tube": (270, 534), "digit": (186, 333), "colon": (66, 333), "window": (42, 78)},
}

GARMIN_SCREEN = (454, 454)
GARMIN_CENTER = (227, 227)
GARMIN_RADIUS = 227

AOD_COLON_SIZE = 4
AOD_COLON_YS = (208, 244)
# Burn-in: парні/непарні хвилини. Відносний зсув (6, 6) > товщини штриха 4 px.
AOD_OFFSET_EVEN = (-3, -3)
AOD_OFFSET_ODD = (3, 3)
AOD_MAX_RATIO = 0.06  # найгірші 4 цифри + двокрапка; платформа ≤ 10%

ICON_SIZE = (24, 24)
ICON_NAMES: tuple[str, ...] = (
    "steps",
    "battery",
    "body_battery",
    "floors",
    "active_min",
    "stress",
    "heart",
    "temp",
    "date",
)

FONT_FILE = "SourceCodePro-Regular.ttf"
BMFONT_SIZE = 22
BMFONT_NAME = "nixie_22"
BMFONT_CHARS = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    "0123456789%°+-.: /"
    "АБВГҐДЕЁЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"
    "абвгґдеёєжзиіїйклмнопрстуфхцчшщъыьэюя"
    "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞß"
    "àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþ"
    "ĄĆĘŁŃŚŹŻąćęłńśźżČĎĚŇŘŠŤŮŽčďěňřšťůž"
)

IOS_MEDIUM_PT = (338, 158)
IOS_SMALL_PT = (158, 158)
IOS_WIDGET_MARGIN_PT = 8
IOS_SCALE = 3

LAMP_PRESETS: dict[str, str] = {
    "amber":    "#FF6A00",
    "crimson":  "#FF2A2A",
    "emerald":  "#2BFFB8",
    "cyan":     "#38D9FF",
    "violet":   "#C44DFF",
    "tungsten": "#FFF2D6",
}


def validate_spec() -> None:
    for name, cfg in SETS.items():
        tw, th = cfg["tube"]
        dw, dh = cfg["digit"]
        wx, wy = cfg["window"]

        assert wx * 2 + dw == tw, f"{name}: window X not centered ({wx}*2 + {dw} != {tw})"
        assert wy + dh < th - 20, f"{name}: insufficient bottom socket height"
        assert 0.15 <= INSET_X <= 0.30 and 0.08 <= INSET_Y <= 0.25, "INSET out of safe bounds"
        assert 0.02 <= STROKE_RATIO <= 0.10, "STROKE_RATIO out of safe bounds"

    for key in ("tube", "digit", "colon", "window"):
        assert SETS["IOS"][key] == tuple(v * 3 for v in SETS["XL"][key]), (
            f"IOS.{key} must equal 3x XL.{key}"
        )

    dx = AOD_OFFSET_ODD[0] - AOD_OFFSET_EVEN[0]
    dy = AOD_OFFSET_ODD[1] - AOD_OFFSET_EVEN[1]
    assert abs(dx) > AOD_STROKE_PX and abs(dy) > AOD_STROKE_PX, (
        "AOD burn-in offset must exceed AOD stroke on both axes"
    )


if __name__ == "__main__":
    validate_spec()
    print("spec.py validation passed.")