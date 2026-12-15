/**
 * Keep the video and optional captions, not an ever-growing list of YouTube
 * overlays. Visibility preserves layout, zoom and pan while late overlays stay hidden.
 */
export const YOUTUBE_CAPTURE_CSS = `
	body, body * { visibility: hidden !important; }
	.html5-video-container, .html5-video-container video,
	.ytp-caption-window-container, .ytp-caption-window-container * {
		visibility: visible !important;
	}
	video::-webkit-media-controls { display: none !important; }
`;

/** Persistent player presentation also retains the initial poster and actionable playback errors. */
export const YOUTUBE_PLAYER_CSS = YOUTUBE_CAPTURE_CSS + `
	.ytp-cued-thumbnail-overlay-image, .ytp-error, .ytp-error * {
		visibility: visible !important;
	}
`;
