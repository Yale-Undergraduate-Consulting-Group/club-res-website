"""Data visualization: on-brand charts, made and exported in the member's browser."""
from app.modules import Module

# ponytail: no routes, tables, jobs or settings. The studio runs in the browser
# and keeps nothing on the server. The manifest is what lists the app for a
# member (/api/auth/me) and lets an admin restrict it (Admin → Apps). With no
# server data behind it, a restriction hides the app's tile and menu entry and
# nothing more: the page's code is a public static file like every other page's.
MODULE = Module(id="charts", title="Data visualization")
