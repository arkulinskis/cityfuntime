from anvil import *
from anvil.js import window

from ._anvil_designer import LandingTemplate
from ... import state

# The app's video on the Addanapp YouTube channel (APP_MAKER/youtube/manifest.json), shown in the Watch section.
YT_VIDEO = "f_dhtY7mU2M"
# The step-by-step how-to video (APP_MAKER/youtube/watch_both.py), the second frame in the Watch section.
YT_HOWTO = "8cTw6fFWHSY"


class Landing(LandingTemplate):
    """#landing (Persuade; "About" for members): a page that is a level of the game. Pictures and clips from the engine,
    and a hero who runs over them and bonks monsters (theme/assets/cft-land.js, mounted while the page shows). Static copy
    lives in the template; only the signed-in buttons are set here. The address box hands its text to the start screen."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        me = state.me()
        self.guest_cta.visible = not me
        self.member_cta.visible = bool(me)
        self.dom_nodes["yt_cover"].addEventListener("click", self._play)
        self.dom_nodes["yt_cover_howto"].addEventListener("click", self._play_howto)

    @handle("", "show")
    def form_show(self, **event_args):
        window.CFTLand.mount(self.dom_nodes["land"])

    @handle("", "hide")
    def form_hide(self, **event_args):
        window.CFTLand.unmount()

    def _play(self, event):
        """Swap the video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame"].innerHTML = (
            '<span class="cf-wait mid" role="status">Loading the video</span><iframe src="https://www.youtube-nocookie.com/embed/' + YT_VIDEO + '?autoplay=1&rel=0&playsinline=1" '
            'title="City Fun Time video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')


    def _play_howto(self, event):
        """Swap the how-to video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame_howto"].innerHTML = (
            '<span class="cf-wait mid" role="status">Loading the video</span><iframe src="https://www.youtube-nocookie.com/embed/' + YT_HOWTO + '?autoplay=1&rel=0&playsinline=1" '
            'title="City Fun Time how-to video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')