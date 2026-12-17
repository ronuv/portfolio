"""Optional: bundle everything into one self-contained HTML file (handy for quick sharing).
Usage: python3 build-single-file.py   ->  writes ronuv-single.html"""

import base64
import mimetypes
import os
import re


def rd(p):
    return open(p, encoding="utf-8").read()


html = rd("playful.html")

# Inline the stylesheet. Matches both <link ... href="style.css"> and <link ... href="style.css" />.
html = re.sub(
    r'<link rel="stylesheet" href="style\.css"\s*/?>',
    lambda m: "<style>\n" + rd("style.css") + "</style>",
    html,
)

# Inline the scripts.
for f in ("config.js", "content.js", "contact-text.js", "script.js"):
    html = html.replace('<script src="%s"></script>' % f, "<script>\n" + rd(f) + "</script>")

# Inline the images as data URLs.
for f in sorted(os.listdir("assets")):
    mt = mimetypes.guess_type(f)[0] or "image/webp"
    data = base64.b64encode(open("assets/" + f, "rb").read()).decode()
    html = html.replace("assets/" + f, "data:%s;base64,%s" % (mt, data))

open("ronuv-single.html", "w", encoding="utf-8").write(html)
print("wrote ronuv-single.html", len(html))
