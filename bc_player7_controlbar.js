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

    function positionTranscriptButton() {
        var playerElement = player.el();

        if (!playerElement) {
            return false;
        }

        var transcriptButton = playerElement.querySelector(
            '.vjs-transcript-control'
        );

        var chromecastButton = playerElement.querySelector(
            '.vjs-chromecast-receiver-button'
        );

        if (!transcriptButton || !chromecastButton) {
            return false;
        }

        var controlBar = chromecastButton.parentNode;

        if (!controlBar) {
            return false;
        }

        /*
         * Move the actual Transcript button immediately before Chromecast.
         * This keeps keyboard/DOM order consistent with visual order.
         */
        if (transcriptButton.nextElementSibling !== chromecastButton) {
            controlBar.insertBefore(transcriptButton, chromecastButton);
        }

        /*
         * Give Transcript the same order number as Chromecast. Because
         * Transcript sits directly before Chromecast in the DOM, an equal
         * order keeps it immediately to Chromecast's left. This keeps
         * working if Player 7 renumbers its controls (for example when
         * skip buttons are turned on).
         */
        transcriptButton.style.setProperty(
            'order',
            getComputedStyle(chromecastButton).order,
            'important'
        );

        return true;
    }

    // Re-check on every video load (covers playlists and video changes).
    player.on('loadstart', updateTranscriptVisibility);
    player.on('loadedmetadata', updateTranscriptVisibility);
    
    // Re-sync position if Player 7 re-lays out the control bar.
     player.on(['playerresize', 'fullscreenchange'], positionTranscriptButton);

    player.ready(function () {
        updateTranscriptVisibility();

        if (positionTranscriptButton()) {
            return;
        }

        observer = new MutationObserver(function () {
            if (positionTranscriptButton()) {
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
