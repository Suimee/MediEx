"""
MediEx launcher with the extra UI (theme + extras + body map).

Usage:   python run.py
It loads your existing app.py unchanged and automatically injects every extra
file that exists in the static folder. Delete a file to turn that part off.
"""
import os
import threading
import webbrowser

from app import app

HERE = os.path.dirname(os.path.abspath(__file__))
STATIC = os.path.join(HERE, "static")

# Injected in this order, only if the file exists.
CSS_FILES = ["theme.css"]
JS_FILES = ["extras.js", "bodymap.js", "nlp.js", "knowledge.js"]


def _ver(name):
    """File modification time, so the browser reloads the file when it changes."""
    try:
        return int(os.path.getmtime(os.path.join(STATIC, name)))
    except OSError:
        return None


def _snippets():
    head = (
        '<meta name="theme-color" content="#0e8fa0">'
        # sets light/dark BEFORE the page paints (prevents a white flash)
        "<script>(function(){try{var t=localStorage.getItem('mediex-theme');"
        "if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}"
        "document.documentElement.setAttribute('data-theme',t)}catch(e){}})();</script>"
    )
    for f in CSS_FILES:
        v = _ver(f)
        if v is not None:
            head += '<link rel="stylesheet" href="/static/%s?v=%d">' % (f, v)
    body = ""
    for f in JS_FILES:
        v = _ver(f)
        if v is not None:
            body += '<script src="/static/%s?v=%d"></script>' % (f, v)
    return head, body


@app.after_request
def add_extras(resp):
    if (resp.status_code == 200 and resp.mimetype == "text/html"
            and not resp.direct_passthrough):
        html = resp.get_data(as_text=True)
        if "data-theme" not in html and "</head>" in html:
            head, body = _snippets()          # re-read each time, so edits show up
            html = html.replace("</head>", head + "</head>", 1)
            html = html.replace("</body>", body + "</body>", 1)
            resp.set_data(html)
    return resp


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    url = "http://127.0.0.1:%d" % port
    if os.environ.get("NO_BROWSER") != "1":
        threading.Timer(1.2, lambda: webbrowser.open(url)).start()
    print("\n  MediEx is running ->", url, "\n  Press CTRL+C to stop.\n")
    app.run(host="127.0.0.1", port=port, debug=False)
