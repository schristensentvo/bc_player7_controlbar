videojs.registerPlugin('bc_player7_controlbar', function () {
    var player = this;
    var observer = null;
    var timeout = null;

    /*
     * Metadata track labels that count as a transcript, in lowercase
     * with accents removed. "Description" is the same word in English
     * and French. Thumbnail tracks are also kind=metadata but use the
     * label "thumbnails", so they are not matched. Caption tracks use
     * kind=captions, so they are not matched either.
     */
    var TRANSCRIPT_LABELS = [
        'description',
        'english',
        'anglais',
        'french',
        'francais'
    ];

    /*
     * Lowercase, trim and strip accents so "Français" matches "francais".
     */
    function normalizeLabel(label) {
        return label
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    /*
     * A transcript exists only if the video has a metadata track with
     * one of the labels above.
     */
    function hasDescriptionTrack() {
        var tracks = (player.mediainfo && player.mediainfo.text_tracks) || [];

        return tracks.some(function (track) {
            return track &&
                track.kind === 'metadata' &&
                typeof track.label === 'string' &&
                TRANSCRIPT_LABELS.indexOf(normalizeLabel(track.label)) !== -1;
        });
    }

    /*
     * Toggle a class on the player. The CSS hides Transcript when the
     * class is present, even if the shared plugin re-inserts the button.
     */
    function updateTranscriptVisibility() {
        if (hasDescriptionTrack()) {
            player.removeClass('tvo-no-transcript');
        } else {
            player.addClass('tvo-no-transcript');
        }
    }

    /*
     * Position Transcript in the right-side control group.
     *
     * Returns:
     *   'chromecast' - placed directly before Chromecast (final position)
     *   'settings'   - Chromecast does not exist in this browser
     *                  (e.g. Firefox, Safari), so placed directly
     *                  after Settings instead
     *   false        - Transcript or its anchor has not been created yet
     *
     * The element is moved in the DOM (not just visually), and given the
     * same flex order as its anchor, so keyboard order matches visual order.
     */
    function positionTranscriptButton() {
        var playerElement = player.el();

        if (!playerElement) {
            return false;
        }

        var transcriptButton = playerElement.querySelector(
            '.vjs-transcript-control'
        );

        if (!transcriptButton) {
            return false;
        }

        var chromecastButton = playerElement.querySelector(
            '.vjs-chromecast-receiver-button'
        );

        // Preferred anchor: directly before Chromecast.
        if (chromecastButton && chromecastButton.parentNode) {
            if (transcriptButton.nextElementSibling !== chromecastButton) {
                chromecastButton.parentNode.insertBefore(
                    transcriptButton,
                    chromecastButton
                );
            }

            transcriptButton.style.setProperty(
                'order',
                window.getComputedStyle(chromecastButton).order,
                'important'
            );

            return 'chromecast';
        }

        // Fallback anchor: directly after Settings.
        var settingsWrapper = playerElement.querySelector(
            '.vjs-settings-button-wrapper'
        );

        if (settingsWrapper && settingsWrapper.parentNode) {
            if (settingsWrapper.nextElementSibling !== transcriptButton) {
                settingsWrapper.parentNode.insertBefore(
                    transcriptButton,
                    settingsWrapper.nextElementSibling
                );
            }

            transcriptButton.style.setProperty(
                'order',
                window.getComputedStyle(settingsWrapper).order,
                'important'
            );

            return 'settings';
        }

        return false;
    }

    // Re-check on every video load (covers playlists and video changes).
    player.on('loadstart', updateTranscriptVisibility);
    player.on('loadedmetadata', updateTranscriptVisibility);

    // Re-sync position if Player 7 re-lays out the control bar.
    player.on(['playerresize', 'fullscreenchange'], function () {
        positionTranscriptButton();
    });

    player.ready(function () {
        updateTranscriptVisibility();

        // Already in the final position.
        if (positionTranscriptButton() === 'chromecast') {
            return;
        }

        /*
         * Keep watching in case Transcript or Chromecast is created later.
         * Stop once Transcript is placed before Chromecast. In browsers
         * without Google Cast, Chromecast never appears, so the Settings
         * fallback stays in place and the observer stops at the timeout.
         */
        observer = new MutationObserver(function () {
            if (positionTranscriptButton() === 'chromecast') {
                observer.disconnect();
                observer = null;

                if (timeout) {
                    clearTimeout(timeout);
                    timeout = null;
                }
            }
        });

        observer.observe(player.el(), {
            childList: true,
            subtree: true
        });

        timeout = setTimeout(function () {
            if (observer) {
                observer.disconnect();
                observer = null;
            }
        }, 15000);
    });
});
