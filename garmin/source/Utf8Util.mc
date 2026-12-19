import Toybox.Lang;
import Toybox.StringUtil;

module Utf8Util {
    function toUpperCodepoint(cp as Number) as Number {
        if (cp >= 0x0061 && cp <= 0x007A) { return cp - 0x20; }
        if (cp >= 0x0430 && cp <= 0x044F) { return cp - 0x20; }
        if (cp == 0x0451) { return 0x0401; }
        if (cp == 0x0454) { return 0x0404; }
        if (cp == 0x0456) { return 0x0406; }
        if (cp == 0x0457) { return 0x0407; }
        if (cp == 0x0491) { return 0x0490; }
        if (cp >= 0x00E0 && cp <= 0x00FE && cp != 0x00F7) { return cp - 0x20; }
        if (cp == 0x0105) { return 0x0104; }
        if (cp == 0x0107) { return 0x0106; }
        if (cp == 0x010D) { return 0x010C; }
        if (cp == 0x010F) { return 0x010E; }
        if (cp == 0x0119) { return 0x0118; }
        if (cp == 0x011B) { return 0x011A; }
        if (cp == 0x0142) { return 0x0141; }
        if (cp == 0x0144) { return 0x0143; }
        if (cp == 0x0148) { return 0x0147; }
        if (cp == 0x0159) { return 0x0158; }
        if (cp == 0x015B) { return 0x015A; }
        if (cp == 0x0161) { return 0x0160; }
        if (cp == 0x0165) { return 0x0164; }
        if (cp == 0x016F) { return 0x016E; }
        if (cp == 0x017A) { return 0x0179; }
        if (cp == 0x017C) { return 0x017B; }
        if (cp == 0x017E) { return 0x017D; }
        return cp;
    }

    function toUpper(input as String) as String {
        var chars = input.toCharArray();
        var len = chars.size();
        for (var i = 0; i < len; i++) {
            var cp = chars[i].toNumber();
            var up = toUpperCodepoint(cp);
            if (up != cp) {
                chars[i] = up.toChar();
            }
        }
        return StringUtil.charArrayToString(chars);
    }

    function toUpperTrimmed(input as String, maxChars as Number) as String {
        var chars = input.toCharArray();
        var len = chars.size();
        while (len > 0) {
            var tail = chars[len - 1].toNumber();
            if (tail == 0x2E || tail == 0x20) {
                len -= 1;
            } else {
                break;
            }
        }
        if (maxChars > 0 && len > maxChars) {
            len = maxChars;
        }
        if (len == 0) {
            return "";
        }
        var out = new Array<Char>[len];
        for (var i = 0; i < len; i++) {
            out[i] = toUpperCodepoint(chars[i].toNumber()).toChar();
        }
        return StringUtil.charArrayToString(out);
    }
}
