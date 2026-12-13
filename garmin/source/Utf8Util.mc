import Toybox.Lang;
import Toybox.StringUtil;

module Utf8Util {
    function toUpper(input as String) as String {
        var chars = input.toCharArray();
        var len = chars.size();
        for (var i = 0; i < len; i++) {
            var cp = chars[i].toNumber();
            var up = cp;
            if (cp >= 0x0061 && cp <= 0x007A) {
                up = cp - 0x20;
            } else if (cp >= 0x0430 && cp <= 0x044F) {
                up = cp - 0x20;
            } else if (cp == 0x0451) {
                up = 0x0401;
            } else if (cp == 0x0454) {
                up = 0x0404;
            } else if (cp == 0x0456) {
                up = 0x0406;
            } else if (cp == 0x0457) {
                up = 0x0407;
            } else if (cp == 0x0491) {
                up = 0x0490;
            } else if (cp >= 0x00E0 && cp <= 0x00FE && cp != 0x00F7) {
                up = cp - 0x20;
            } else if (cp == 0x0105) {
                up = 0x0104;
            } else if (cp == 0x0107) {
                up = 0x0106;
            } else if (cp == 0x010D) {
                up = 0x010C;
            } else if (cp == 0x010F) {
                up = 0x010E;
            } else if (cp == 0x0119) {
                up = 0x0118;
            } else if (cp == 0x011B) {
                up = 0x011A;
            } else if (cp == 0x0142) {
                up = 0x0141;
            } else if (cp == 0x0144) {
                up = 0x0143;
            } else if (cp == 0x0148) {
                up = 0x0147;
            } else if (cp == 0x0159) {
                up = 0x0158;
            } else if (cp == 0x015B) {
                up = 0x015A;
            } else if (cp == 0x0161) {
                up = 0x0160;
            } else if (cp == 0x0165) {
                up = 0x0164;
            } else if (cp == 0x016F) {
                up = 0x016E;
            } else if (cp == 0x017A) {
                up = 0x0179;
            } else if (cp == 0x017C) {
                up = 0x017B;
            } else if (cp == 0x017E) {
                up = 0x017D;
            }
            if (up != cp) {
                chars[i] = up.toChar();
            }
        }
        return StringUtil.charArrayToString(chars);
    }
}
