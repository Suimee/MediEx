"""
MediEx launcher with the extra UI (new theme + extra features).

Usage:   python run.py
It loads your existing app.py unchanged and automatically injects
static/theme.css and static/extras.js into the page.
Delete run.py / theme.css / extras.js any time to go back to the original look.
"""
import os
import threading
import webbrowser

from app import app

HERE = os.path.dirname(os.path.abspath(__file__))


def _ver(name):
    """File modification time, so the browser reloads the file when it changes."""
    try:
        return int(os.path.getmtime(os.path.join(HERE, "static", name)))
    except OSError:
        return 0


HEAD_SNIPPET = (
    '<meta name="theme-color" content="#0e8fa0">'
    # sets light/dark BEFORE the page paints (prevents a white flash)
    "<script>(function(){try{var t=localStorage.getItem('mediex-theme');"
    "if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}"
    "document.documentElement.setAttribute('data-theme',t)}catch(e){}})();</script>"
    '<link rel="stylesheet" href="/static/theme.css?v=%d">' % _ver("theme.css")
)
BODY_SNIPPET = '<script src="/static/extras.js?v=%d"></script>' % _ver("extras.js")


@app.after_request
def add_extras(resp):
    if (resp.status_code == 200 and resp.mimetype == "text/html"
            and not resp.direct_passthrough):
        html = resp.get_data(as_text=True)
        if "/static/theme.css" not in html and "</head>" in html:
            html = html.replace("</head>", HEAD_SNIPPET + "</head>", 1)
            html = html.replace("</body>", BODY_SNIPPET + "</body>", 1)
            resp.set_data(html)
    return resp


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    url = "http://127.0.0.1:%d" % port
    if os.environ.get("NO_BROWSER") != "1":
        threading.Timer(1.2, lambda: webbrowser.open(url)).start()
    print("\n  MediEx is running ->", url, "\n  Press CTRL+C to stop.\n")
    app.run(host="127.0.0.1", port=port, debug=False)
